import React, { useState, useEffect } from "react";
import { createPayroll, employeename } from "../../api/services/projectServices";
import { useNavigate } from "react-router-dom";

function Adjustment() {
    const navigate = useNavigate();
    const empid = localStorage.getItem("empId");

    const [payrolls, setPayrolls] = useState([
        { id: Date.now(), empId: "", type: "", month: "", amount: "", note: "" },
    ]);
    const [employees, setEmployees] = useState([]);
    const [openDropdownId, setOpenDropdownId] = useState(null);
    const [openMonthDropdownId, setOpenMonthDropdownId] = useState(null);
    const [empSearch, setEmpSearch] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchEmployees = async () => {
            try {
                setLoading(true);
                const res = await employeename(empid);
                const list = Array.isArray(res.data) ? res.data : [];
                const activeOnly = list.filter((emp) => {
                    if (emp.status !== undefined && emp.status !== null && emp.status !== "") {
                        return String(emp.status).trim().toLowerCase() === "active";
                    }
                    if (emp.isActive !== undefined) return Boolean(emp.isActive);
                    return true;
                });
                setEmployees(activeOnly);
            } catch {
                setError("Failed to fetch employees.");
            } finally {
                setLoading(false);
            }
        };
        fetchEmployees();
    }, [empid]);

    const handleChange = (id, e) => {
        const { name, value } = e.target;
        setPayrolls(prev =>
            prev.map(p =>
                p.id === id ? { ...p, [name]: value } : p
            )
        );
    };

    const handleAddFields = () => {
        setPayrolls(prev => [
            ...prev,
            { id: Date.now(), empId: "", type: "", month: "", amount: "", note: "" },
        ]);
    };

    const handleRemoveFields = (id) => {
        setPayrolls(prev => prev.filter(p => p.id !== id));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            for (const { id, ...data } of payrolls) {
                await createPayroll(data);
            }
            alert("Payroll entry created successfully!");
            navigate("/adjustment-table");
        } catch {
            alert("An error occurred while submitting the payroll data.");
        }
    };

    if (loading) {
        return <p className="text-xl text-center mt-32 text-indigo-700">Loading...</p>;
    }

    if (error) {
        return <p className="text-xl text-center mt-32 text-red-600">{error}</p>;
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 px-4 py-16">

            {/* TITLE */}
            <div className="max-w-5xl mx-auto mt-20 mb-12 px-4">
                <h2 className="text-4xl font-bold text-center text-indigo-800 mb-3">
                    Create Adjustment
                </h2>
                <p className="text-center text-gray-600">
                    Add payroll adjustments for employees
                </p>
            </div>

            {/* FORM CARD */}
            <form
                onSubmit={handleSubmit}
                className="max-w-5xl mx-auto bg-white/90 backdrop-blur
                           border border-indigo-100 rounded-2xl shadow-2xl p-10"
            >
                {payrolls.map(payroll => (
                    <div
                        key={payroll.id}
                        className="bg-indigo-50 border border-indigo-200
                                   rounded-xl p-6 mb-8 space-y-5"
                    >
                        {/* Employee */}
                        <div className="relative">
                            <label className="block text-sm font-semibold text-indigo-700 mb-2">
                                Employee
                            </label>
                            <button
                                type="button"
                                onClick={() => {
                                    setOpenDropdownId(openDropdownId === payroll.id ? null : payroll.id);
                                    setEmpSearch("");
                                }}
                                className="w-full p-3 rounded-lg border border-indigo-300 bg-white text-left flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                            >
                                <span className={payroll.empId ? "text-gray-900 font-medium" : "text-gray-400"}>
                                    {employees.find((e) => String(e.id) === String(payroll.empId))?.name ||
                                        "Select Employee"}
                                </span>
                                <span className="text-gray-400 text-xs">▼</span>
                            </button>
                            {openDropdownId === payroll.id && (
                                <div className="absolute z-30 mt-1 w-full bg-white border border-indigo-200 rounded-xl shadow-lg overflow-hidden">
                                    <div className="p-2 border-b border-gray-100">
                                        <input
                                            type="text"
                                            value={empSearch}
                                            onChange={(e) => setEmpSearch(e.target.value)}
                                            placeholder="Search active employee..."
                                            autoFocus
                                            className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
                                        />
                                    </div>
                                    <div className="max-h-56 overflow-y-auto divide-y divide-gray-50">
                                        {employees
                                            .filter((emp) =>
                                                (emp.name || "")
                                                    .toLowerCase()
                                                    .includes(empSearch.trim().toLowerCase())
                                            )
                                            .map((emp) => (
                                                <button
                                                    type="button"
                                                    key={emp.id}
                                                    onClick={() => {
                                                        handleChange(payroll.id, {
                                                            target: { name: "empId", value: emp.id },
                                                        });
                                                        setOpenDropdownId(null);
                                                    }}
                                                    className={`w-full text-left px-4 py-2.5 text-sm hover:bg-indigo-50 transition ${
                                                        String(payroll.empId) === String(emp.id)
                                                            ? "bg-indigo-50 text-indigo-700 font-semibold"
                                                            : "text-gray-700"
                                                    }`}
                                                >
                                                    {emp.name}
                                                </button>
                                            ))}
                                        {employees.filter((emp) =>
                                            (emp.name || "")
                                                .toLowerCase()
                                                .includes(empSearch.trim().toLowerCase())
                                        ).length === 0 && (
                                            <div className="px-4 py-3 text-xs text-gray-400 text-center">
                                                No active employees found
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Type */}
                        <div>
                            <label className="block text-sm font-semibold text-indigo-700 mb-2">
                                Type
                            </label>
                            <select
                                name="type"
                                value={payroll.type}
                                onChange={(e) => handleChange(payroll.id, e)}
                                required
                                className="w-full p-3 rounded-lg border border-indigo-300"
                            >
                                <option value="">Select Type</option>
                                <option value="Allowances">Allowances</option>
                                <option value="Deductions">Deductions</option>
                                <option value="Advance">Advance</option>
                            </select>
                        </div>

                        {/* Month */}
                        <div className="relative">
                            <label className="block text-sm font-semibold text-indigo-700 mb-2">
                                Month
                            </label>
                            <button
                                type="button"
                                onClick={() =>
                                    setOpenMonthDropdownId(
                                        openMonthDropdownId === payroll.id ? null : payroll.id
                                    )
                                }
                                className="w-full p-3 rounded-lg border border-indigo-300 bg-white text-left flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
                            >
                                <span className={payroll.month ? "text-gray-900 font-medium" : "text-gray-400"}>
                                    {payroll.month || "Select Month"}
                                </span>
                                <span className="text-gray-400 text-xs">▼</span>
                            </button>
                            {openMonthDropdownId === payroll.id && (
                                <div className="absolute z-30 mt-1 w-full bg-white border border-indigo-200 rounded-xl shadow-lg p-2 grid grid-cols-3 gap-1.5">
                                    {[
                                        "January","February","March","April","May","June",
                                        "July","August","September","October","November","December"
                                    ].map((month) => (
                                        <button
                                            type="button"
                                            key={month}
                                            onClick={() => {
                                                handleChange(payroll.id, {
                                                    target: { name: "month", value: month },
                                                });
                                                setOpenMonthDropdownId(null);
                                            }}
                                            className={`px-2.5 py-2 rounded-lg text-xs font-medium text-center transition ${
                                                payroll.month === month
                                                    ? "bg-indigo-600 text-white"
                                                    : "bg-slate-50 text-gray-700 hover:bg-indigo-50 hover:text-indigo-700"
                                            }`}
                                        >
                                            {month}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Amount */}
                        <div>
                            <label className="block text-sm font-semibold text-indigo-700 mb-2">
                                Amount
                            </label>
                            <input
                                type="number"
                                name="amount"
                                value={payroll.amount}
                                onChange={(e) => handleChange(payroll.id, e)}
                                required
                                className="w-full p-3 rounded-lg border border-indigo-300"
                            />
                        </div>

                        {/* Note */}
                        <div>
                            <label className="block text-sm font-semibold text-indigo-700 mb-2">
                                Note
                            </label>
                            <textarea
                                name="note"
                                value={payroll.note}
                                onChange={(e) => handleChange(payroll.id, e)}
                                rows="4"
                                className="w-full p-3 rounded-lg border border-indigo-300"
                            />
                        </div>

                        {payrolls.length > 1 && (
                            <div className="text-right">
                                <button
                                    type="button"
                                    onClick={() => handleRemoveFields(payroll.id)}
                                    className="text-red-600 font-semibold hover:underline"
                                >
                                    Remove
                                </button>
                            </div>
                        )}
                    </div>
                ))}

                {/* ACTION BUTTONS */}
              <div className="flex justify-between items-center mt-12">
    {/* LEFT SIDE – ADD MORE */}
    <button
        type="button"
        onClick={handleAddFields}
        className="bg-emerald-600 hover:bg-emerald-700
                   text-white px-8 py-3 rounded-xl shadow-lg"
    >
        + Add More
    </button>

    {/* RIGHT SIDE – CANCEL & SUBMIT */}
    <div className="flex gap-4">
        <button
            type="button"
            onClick={() => navigate("/adjustment-table")}
            className="bg-gray-500 hover:bg-gray-600
                       text-white px-8 py-3 rounded-xl shadow-lg"
        >
            Cancel
        </button>

        <button
            type="submit"
            className="bg-indigo-600 hover:bg-indigo-700
                       text-white px-10 py-3 rounded-xl shadow-lg"
        >
            Submit
        </button>
    </div>
</div>

            </form>
        </div>
    );
}

export default Adjustment;