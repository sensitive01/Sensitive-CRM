// const express = require('express');
// const dotenv = require('dotenv');
// const bodyParser = require('body-parser');
// const db = require('./config/db');
// const cors = require('cors');
// // const fetch = require('node-fetch'); 
// const adminRoute =require('./routes/adminRoute')
// const projectRouter = require('./routes/projectRoute')
// const taskRouter = require('./routes/taskRoute')
// const verificationRoutes = require("./routes/verificationRoutes")
// const clientRoutes = require('./routes/clientRoutes')
// const leaveRoutes = require('./routes/leaveRoutes')
// const attendanceRoutes = require('./routes/attendanceRoutes')
// const superadminRouter = require('./routes/superadminRoutes');
// const leadRoutes = require('./routes/leadRoute');
// const payrollRoutes = require('./routes/payrollRoute');
// const updateLogRoutes = require('./routes/updatelogRoute');
// const paymentRoutes =  require('./routes/paymentRoute');
// const expenseRoutes =  require('./routes/expenseRoute');
// const momRoutes =  require('./routes/momRoute');
// const quotationRoutes =  require('./routes/quotationRoute');
// const placesRoutes = require('./routes/placesRoutes');
// const placeDetailsRoute = require("./routes/placeDetailsRoute");
// const emailOTP = require("./routes/emailotpRoute")
// const googleAuthRoutes = require("./routes/googleAuthRoutes");

// dotenv.config();

// const app = express();
// const PORT = 3000;

// app.use(express.json({ limit: "20mb" }));
// app.use(bodyParser.json());
// app.use(cors());

// app.use('/', attendanceRoutes);
// app.use('/clients', clientRoutes);
// app.use('/leaves', leaveRoutes);
// app.use('/api/attendance', attendanceRoutes);
// app.use('/leads', leadRoutes);
// app.use('/payroll',payrollRoutes);
// app.use('/updatelog',updateLogRoutes);
// app.use('/payments', paymentRoutes);
// app.use('/expense', expenseRoutes);
// app.use('/mom', momRoutes);
// app.use('/quotation', quotationRoutes);
// app.use('/api', placesRoutes);
// app.use("/api/place-details", placeDetailsRoute);

// app.use("/auth", googleAuthRoutes);


// db(); 
// app.use('/', adminRoute);
// app.use('/project', projectRouter)
// app.use('/task', taskRouter)
// app.use('/employee-login',verificationRoutes);
// app.use('/super-admin', superadminRouter)
// app.use('/admin-login',verificationRoutes);
// app.use('/email',emailOTP);
// app.listen(PORT, () => {
//   console.log(`Server running on port ${PORT}`);
// });

const express = require("express");
const dotenv = require("dotenv");
dotenv.config();

const bodyParser = require("body-parser");
const db = require("./config/db");
const cors = require("cors");

const adminRoute = require("./routes/adminRoute");
const projectRouter = require("./routes/projectRoute");
const taskRouter = require("./routes/taskRoute");
const verificationRoutes = require("./routes/verificationRoutes");
const clientRoutes = require("./routes/clientRoutes");
const leaveRoutes = require("./routes/leaveRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const superadminRouter = require("./routes/superadminRoutes");
const leadRoutes = require("./routes/leadRoute");
const payrollRoutes = require("./routes/payrollRoute");
const updateLogRoutes = require("./routes/updatelogRoute");
const paymentRoutes = require("./routes/paymentRoute");
const expenseRoutes = require("./routes/expenseRoute");
const momRoutes = require("./routes/momRoute");
const quotationRoutes = require("./routes/quotationRoute");
const placesRoutes = require("./routes/placesRoutes");
const placeDetailsRoute = require("./routes/placeDetailsRoute");
const emailOTP = require("./routes/emailotpRoute");
const previewRoutes = require("./routes/previewRoutes");
const dailyFeedRoutes = require("./routes/dailyFeedRoutes");
const { startDailyFeedScheduler } = require("./utils/dailyFeedService");
const { startAttendanceReportScheduler } = require("./utils/attendanceReportService");

// ✅ NEW GOOGLE AUTH ROUTE
const googleAuthRoutes = require("./routes/googleAuthRoutes");
const loginLogRoutes = require("./routes/loginLogRoutes");
const scheduleRoutes = require("./routes/scheduleRoutes");

const app = express();
app.set("trust proxy", true);
const PORT = 3000;

app.use(cors());
app.use(express.json({ limit: "20mb" }));

// ---------------- ROUTES ----------------
app.use("/", attendanceRoutes);
app.use("/attendance", attendanceRoutes);
app.use("/clients", clientRoutes);
app.use("/leaves", leaveRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/leads", leadRoutes);
app.use("/payroll", payrollRoutes);
app.use("/updatelog", updateLogRoutes);
app.use("/payments", paymentRoutes);
app.use("/expense", expenseRoutes);
app.use("/mom", momRoutes);
app.use("/quotation", quotationRoutes);
app.use("/api", placesRoutes);
app.use("/api/place-details", placeDetailsRoute);
app.use("/api/preview", previewRoutes);
app.use("/api/daily-feeds", dailyFeedRoutes);
app.use("/api/login-logs", loginLogRoutes);
app.use("/api/schedules", scheduleRoutes);

// 🔐 AUTH ROUTES
app.use("/auth", googleAuthRoutes);              // ✅ Google Login
app.use("/employee-login", verificationRoutes); // Password login
app.use("/admin-login", verificationRoutes);
app.use("/super-admin", superadminRouter);
app.use("/email", emailOTP);

// ADMIN / PROJECT / TASK
app.use("/", adminRoute);
app.use("/project", projectRouter);
app.use("/task", taskRouter);

// ---------------- DB ----------------
db();
startDailyFeedScheduler();
startAttendanceReportScheduler();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
