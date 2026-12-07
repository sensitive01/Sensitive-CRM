const mongoose = require("mongoose");
const attendanceModel = require("../models/attendanceModel");
const employeeSchema = require("../models/employeeSchema");
const Admin = require("../models/superadminModel");
const { uploadImage } = require("../config/cloudinary");
const { generateAndSendAttendanceReport } = require("../utils/attendanceReportService");

/* =============================== CREATE ATTENDANCE (LOGIN) ================================ */ 
exports.createAttendance = async (req, res) => { 
    try { 
        console.log("CREATE Attendance", req.body); 
        const { employeeId, date } = req.body;

        // Validate employee 
        const empdata = await employeeSchema.findById(employeeId, { name: 1, empId: 1 }); 
        if (!empdata) { 
            return res.status(404).json({ message: "Employee not found" });
        } 

        // Check if attendance already marked for today
        const localDate = new Date();
        const defaultDate = `${localDate.getFullYear()}-${String(localDate.getMonth() + 1).padStart(2, '0')}-${String(localDate.getDate()).padStart(2, '0')}`;
        const checkDate = date || defaultDate;
        const existingAttendance = await attendanceModel.findOne({
            $or: [
                { employeeId: empdata._id },
                { employeeId: empdata._id.toString() },
                { employeeId: empdata.empId }
            ],
            date: checkDate
        });

        if (existingAttendance) {
            return res.status(400).json({ message: "Attendance already marked for today" });
        }

        const attendance = new attendanceModel({ 
            ...req.body, 
            employeeName: empdata.name, 
            employeeId: empdata.empId, // ✅ Use string empId instead of MongoDB _id
            empId: empdata.empId // optional, useful for display 
        }); 

        await attendance.save(); 
        res.status(201).json({ message: "Attendance record created successfully", attendance }); 
    } 
    catch (error) { 
        console.error("Error creating attendance:", error); 
        res.status(400).json({ message: error.message });
    } 
}; 

/* =============================== GET ALL ATTENDANCE ADMIN → ALL EMPLOYEE → OWN ================================ */ 
exports.getAllAttendance = async (req, res) => { 
    try { 
        const { id } = req.params; 
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: "Invalid ID format" });
        }

        const empdata = await employeeSchema.findById(id, { role: 1, empId: 1 }).lean(); 
        let isAdmin = false;

        if (!empdata) { 
            const superadminData = await Admin.findById(id, { _id: 1 }).lean();
            if (superadminData) {
                isAdmin = true;
            } else {
                return res.status(404).json({ message: "Employee or Admin not found" }); 
            }
        } else if (empdata.role === "admin" || empdata.role === "Superadmin" || empdata.role === "superadmin") {
            isAdmin = true;
        }

        const isPaginated =
            req.query.paginated === "true" ||
            req.query.page !== undefined ||
            req.query.limit !== undefined ||
            req.query.exportAll === "true";

        const mapLegacyEmployeeIds = async (records) => {
            const objectIds = [
                ...new Set(
                    records
                        .map((r) => r.employeeId)
                        .filter((val) => val && mongoose.Types.ObjectId.isValid(val))
                ),
            ];
            let empIdMap = {};
            if (objectIds.length > 0) {
                const emps = await employeeSchema
                    .find({ _id: { $in: objectIds } }, { _id: 1, empId: 1 })
                    .lean();
                emps.forEach((emp) => {
                    empIdMap[emp._id.toString()] = emp.empId;
                });
            }
            return records.map((record) => {
                if (record.employeeId && mongoose.Types.ObjectId.isValid(record.employeeId)) {
                    return {
                        ...record,
                        employeeId: empIdMap[record.employeeId.toString()] || record.employeeId,
                    };
                }
                return record;
            });
        };

        const scopeCondition = isAdmin
            ? null
            : {
                  $or: [
                      { employeeId: empdata._id },
                      { employeeId: empdata._id.toString() },
                      { employeeId: empdata.empId },
                  ],
              };

        if (!isPaginated) {
            const attendanceRecords = await attendanceModel
                .find(scopeCondition || {})
                .sort({ createdAt: -1 })
                .lean();
            const formattedRecords = await mapLegacyEmployeeIds(attendanceRecords);
            return res.status(200).json(formattedRecords);
        }

        const andConditions = [];
        if (scopeCondition) andConditions.push(scopeCondition);

        const { search, startDate, endDate, todayOnly, exportAll } = req.query;

        if (todayOnly === "true" && !startDate && !endDate) {
            const todayStr = new Date().toISOString().split("T")[0];
            andConditions.push({
                createdAt: {
                    $gte: new Date(`${todayStr}T00:00:00.000Z`),
                    $lte: new Date(`${todayStr}T23:59:59.999Z`),
                },
            });
        } else if (startDate || endDate) {
            const dateRange = {};
            if (startDate) {
                const start = new Date(`${startDate}T00:00:00.000Z`);
                if (!isNaN(start)) dateRange.$gte = start;
            }
            if (endDate) {
                const end = new Date(`${endDate}T23:59:59.999Z`);
                if (!isNaN(end)) dateRange.$lte = end;
            }
            if (Object.keys(dateRange).length > 0) {
                andConditions.push({ createdAt: dateRange });
            }
        }

        const cleanSearch = typeof search === "string" ? search.trim() : "";
        if (cleanSearch) {
            const escaped = cleanSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const searchRegex = new RegExp(escaped, "i");
            const matchingEmps = await employeeSchema
                .find({ $or: [{ empId: searchRegex }, { name: searchRegex }] }, { _id: 1 })
                .lean();
            const matchingObjectIds = matchingEmps.flatMap((e) => [e._id, e._id.toString()]);

            const searchOr = [
                { employeeName: searchRegex },
                { employeeId: searchRegex },
                { workReport: searchRegex },
                { logintime: searchRegex },
                { logouttime: searchRegex },
            ];
            if (matchingObjectIds.length > 0) {
                searchOr.push({ employeeId: { $in: matchingObjectIds } });
            }
            andConditions.push({ $or: searchOr });
        }

        const query = andConditions.length > 0 ? { $and: andConditions } : {};
        const pageNum = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limitNum =
            exportAll === "true"
                ? 10000
                : Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 200);
        const skip = exportAll === "true" ? 0 : (pageNum - 1) * limitNum;

        const [total, rawRecords] = await Promise.all([
            attendanceModel.countDocuments(query),
            attendanceModel
                .find(query)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limitNum)
                .lean(),
        ]);

        const formattedRecords = await mapLegacyEmployeeIds(rawRecords);

        res.status(200).json({
            data: formattedRecords,
            total,
            page: pageNum,
            limit: limitNum,
            totalPages: Math.max(Math.ceil(total / limitNum), 1),
        });
    } 
    catch (error) { 
        console.error("Error fetching attendance:", error); 
        res.status(500).json({ message: error.message }); 
    } 
}; 

/* =============================== LOGOUT ATTENDANCE ================================ */ 
exports.logoutAttendance = async (req, res) => { 
    try { 
        const { id } = req.params; 
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: "Invalid ID format" });
        }
        const { logouttime, workReport } = req.body; 

        if (!logouttime) { 
            return res.status(400).json({ message: "Logout time is required" }); 
        } 

        if (!workReport) { 
            return res.status(400).json({ message: "Work report is required" }); 
        } 

        const updateData = { logouttime, workReport }; 

        // Upload attachment if exists 
        if (req.file) { 
            try { 
                updateData.attachment = await uploadImage(req.file.buffer); 
            } 
            catch (uploadError) { 
                console.error("Cloudinary upload failed:", uploadError); 
                return res.status(400).json({ message: "Attachment upload failed" }); 
            } 
        } 

        const updatedAttendance = await attendanceModel.findByIdAndUpdate(id, { $set: updateData }, { new: true }); 
        if (!updatedAttendance) { 
            return res.status(404).json({ message: "Attendance record not found" }); 
        } 

        res.status(200).json({ message: "Logout successful", updatedAttendance }); 
    } 
    catch (error) { 
        console.error("Error updating logout:", error); 
        res.status(500).json({ message: error.message }); 
    } 
}; 

/* =============================== TOTAL ATTENDANCE COUNT ================================ */ 
exports.getTotalAttendance = async (req, res) => { 
    try { 
        const totalAttendance = await attendanceModel.countDocuments(); 
        res.status(200).json({ TotalAttendance: totalAttendance }); 
    } 
    catch (error) { 
        console.error("Error fetching total attendance:", error); 
        res.status(500).json({ message: error.message }); 
    } 
}; 

/* =============================== ADMIN: TOTAL PRESENT TODAY ================================ */ 
exports.getTodayPresentCount = async (req, res) => { 
    try { 
        // Get today's date in YYYY-MM-DD format 
        const today = new Date().toISOString().split("T")[0]; 

        // Count employees who logged in today 
        const presentCount = await attendanceModel.countDocuments({ date: today }); 
        res.status(200).json({ date: today, presentToday: presentCount || 0 }); 
    } 
    catch (error) { 
        console.error("Error fetching today's present count:", error); 
        res.status(500).json({ message: error.message }); 
    } 
}; 

/* =============================== EMPLOYEE: MONTHLY LOGIN COUNT ================================ */ 
// const getMyMonthlyAttendanceCount = async (req, res) => {
//   try {
//     // Get empId from login/session/token (example: from req.user or req.params)
//     const empId = req.params.empId; // or req.user.empId if using auth middleware

//     // Find employee document
//     const employee = await Employee.findOne({ empId: empId });
//     if (!employee) return res.status(404).json({ count: 0, message: "Employee not found" });

//     const now = new Date();
//     const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
//     const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

//     // Count attendance for this employee in current month
//     const count = await Attendance.countDocuments({
//       employee: employee._id,
//       date: { $gte: startOfMonth, $lte: endOfMonth },
//     });

//     return res.status(200).json({ count }); // returns only the number
//   } catch (error) {
//     console.error(error);
//     return res.status(500).json({ message: "Server error" });
//   }
// };

// module.exports = getMyMonthlyAttendanceCount;

exports.getMonthlyAttendanceForEmployee = async (req, res) => {
  try {
    const { empId } = req.params;

    const employee = await employeeSchema.findOne(
      { empId },
      { empId: 1, name: 1 }
    );

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const now = new Date();

    const startOfMonth = new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
      0, 0, 0, 0
    );

    const endOfMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23, 59, 59, 999
    );

    const totalAttendance = await attendanceModel.countDocuments({
      employeeId: empId,
      date: {
        $gte: startOfMonth,
        $lte: endOfMonth,
      },
    });

    res.status(200).json({
      empId: employee.empId,
      employeeName: employee.name,
      month: now.toLocaleString("default", { month: "long" }),
      year: now.getFullYear(),
      totalAttendance,
    });
  } catch (error) {
    console.error("Monthly Attendance Error:", error);
    res.status(500).json({ message: error.message });
  }
};

exports.sendDailyAttendanceReport = async (req, res) => {
  try {
    const { date, to } = req.body || {};
    const result = await generateAndSendAttendanceReport({
      targetDate: date,
      recipientEmail: to,
    });
    res.status(200).json({
      message: "Daily attendance report sent successfully",
      ...result,
    });
  } catch (error) {
    console.error("Error sending daily attendance report:", error);
    res.status(500).json({
      message: "Failed to send daily attendance report",
      error: error.message,
    });
  }
};