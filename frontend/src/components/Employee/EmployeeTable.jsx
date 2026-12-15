import React, { useState, useMemo, useEffect } from "react";
import { Eye, Edit, Trash2, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { FaPlus, FaFileDownload, FaFilter } from "react-icons/fa";
import axios from "axios";
import * as XLSX from "xlsx";

import {
  useTable,
  useGlobalFilter,
  useSortBy,
  usePagination,
} from "react-table";

// Modal Component
const Modal = ({ isOpen, onClose, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-black bg-opacity-50 flex items-center justify-center">
      <div className="relative bg-white rounded-lg max-w-2xl w-full m-4">
        {children}
      </div>
    </div>
  );
};

// Employee Details Modal
const EmployeeDetailsModal = ({ isOpen, onClose, employee }) => {
  if (!employee) return null;
  const combinedShiftTime = `${employee.shiftStartTime || "N/A"} to ${employee.shiftEndTime || "N/A"}`;
  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className="p-4">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">Employee Details</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <X size={24} />
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="col-span-2 flex justify-center">
            <img
              src={employee.profileImage}
              alt={employee.name}
              className="w-32 h-32 rounded-full object-cover border-4 border-blue-100"
            />
          </div>
          <div className="space-y-4 col-span-2">
            <div className="grid grid-cols-2 gap-4">
              <DetailItem
                label="Employee ID"
                value={employee.empId || employee._id}
              />
              <DetailItem label="Name" value={employee.name} />
              <DetailItem label="Designation" value={employee.designation} />
              <DetailItem label="Department" value={employee.department} />
              <DetailItem
                label="Date of Birth"
                value={formatDate(employee.dob)}
              />
              <DetailItem
                label="Date of Joining"
                value={formatDate(employee.doj)}
              />
              <DetailItem
                label="Created Date"
                value={formatDateTime(employee.createdAt)}
              />
              <DetailItem label="Shift Time" value={combinedShiftTime} />
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

// Detail Item
const DetailItem = ({ label, value }) => (
  <div className="bg-gray-50 p-4 rounded-lg">
    <p className="text-sm text-gray-600">{label}</p>
    <p className="font-medium text-gray-900">{value}</p>
  </div>
);

// Date format helpers
const formatDate = (dateString) => {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  return date.toLocaleDateString("en-GB");
};

const formatDateTime = (dateString) => {
  if (!dateString || isNaN(new Date(dateString).getTime())) return "N/A";
  const date = new Date(dateString);
  return (
    date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    }) +
    ", " +
    date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
  );
};

// Main Component
const EmployeeTable = () => {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isFilterApplied, setIsFilterApplied] = useState(false);
  const navigate = useNavigate();

  // Fetch employees
  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const response = await axios.get(
        `${import.meta.env.VITE_BASE_URL}/getallemployees`,
      );
      setEmployees(response.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const applyDateFilter = () => {
    if (!startDate || !endDate) {
      alert("Please select both start and end dates.");
      return;
    }
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    const filteredEmployees = employees.filter((emp) => {
      if (!emp.createdAt) return false;
      const empDate = new Date(emp.createdAt);
      return empDate >= start && empDate <= end;
    });
    setEmployees(filteredEmployees);
    setIsFilterApplied(true);
  };

  const clearFilter = () => {
    setStartDate("");
    setEndDate("");
    setIsFilterApplied(false);
    fetchEmployees();
  };

  // Handle status toggle
  const handleToggleStatus = (row) => {
    const empId = row._id || row.empId;
    if (!empId) {
      console.error("Employee ID is missing for row:", row);
      return;
    }

    const newStatus = row.status === "Active" ? "Inactive" : "Active";

    axios
      .put(`${import.meta.env.VITE_BASE_URL}/updatestatus/${empId}`, {
        status: newStatus,
      })
      .then((res) => {
        console.log("Status updated:", res.data);
        setEmployees((prev) =>
          prev.map((emp) =>
            (emp._id || emp.empId) === empId
              ? { ...emp, status: newStatus }
              : emp,
          ),
        );
      })
      .catch((err) => {
        console.error("Failed to update status:", err);
      });
  };

  // Delete Employee
  const handleEmployeeDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this employee?")) {
      try {
        await axios.delete(
          `${import.meta.env.VITE_BASE_URL}/deleteemployee/${id}`,
        );
        setEmployees((prev) =>
          prev.filter((emp) => (emp._id || emp.empId) !== id),
        );
        alert("Employee deleted successfully!");
      } catch (err) {
        alert("Failed to delete employee.");
      }
    }
  };

  // Export Excel
  const exportToExcel = () => {
    const exportData = employees.map((employee, index) => ({
      "S.No": index + 1,
      "Emp ID": employee.empId || employee._id,
      Name: employee.name,
      Designation: employee.designation,
      Department: employee.department,
      DOB: employee.dob,
      DOJ: employee.doj,
      Status: employee.status,
      "Created Date": employee.createdAt,
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Employee Records");
    XLSX.writeFile(
      workbook,
      `Employee_Records_${new Date().toISOString().split("T")[0]}.xlsx`,
    );
  };

  // Columns
  const columns = useMemo(
    () => [
      { Header: "S.No", accessor: (row, index) => index + 1 },
      {
        Header: "Profile Picture",
        accessor: "profileImage",
        Cell: ({ value, row }) => {
          const initial = (row?.original?.name || "U").charAt(0).toUpperCase();
          return (
            <div className="flex justify-center items-center">
              {value ? (
                <img
                  src={value}
                  alt={initial}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                    if (e.currentTarget.nextSibling) {
                      e.currentTarget.nextSibling.style.display = "flex";
                    }
                  }}
                  className="w-12 h-12 rounded-full object-cover border border-slate-200"
                />
              ) : null}
              <div
                style={{ display: value ? "none" : "flex" }}
                className="w-12 h-12 rounded-full bg-blue-100 text-blue-700 font-semibold text-base items-center justify-center border border-blue-200"
              >
                {initial}
              </div>
            </div>
          );
        },
      },
      { Header: "Emp ID", accessor: "empId" },
      { Header: "Name", accessor: "name" },
      { Header: "Role", accessor: "role" },
      { Header: "Designation", accessor: "designation" },
      { Header: "Department", accessor: "department" },
      {
        Header: "DOB",
        accessor: "dob",
        Cell: ({ value }) => formatDate(value),
      },
      {
        Header: "DOJ",
        accessor: "doj",
        Cell: ({ value }) => formatDate(value),
      },
      {
        Header: "Status",
        accessor: "status",
        Cell: ({ row }) => {
          const status = row.original.status;
          return (
            <span
              onClick={() => handleToggleStatus(row.original)}
              className={`cursor-pointer px-3 py-1 rounded-full text-xs font-medium ${
                status === "Active"
                  ? "bg-green-100 text-green-800"
                  : status === "On Leave"
                    ? "bg-yellow-100 text-yellow-800"
                    : "bg-red-100 text-red-800"
              }`}
              title="Click to toggle status"
            >
              {status}
            </span>
          );
        },
      },
      {
        Header: "Created Date",
        accessor: "createdAt",
        Cell: ({ value }) => formatDateTime(value),
      },
      {
        Header: "Actions",
        accessor: "_id",
        Cell: ({ row }) => {
          const emp = row.original;
          return (
            <div className="flex justify-center space-x-2">
              {/* View Details */}
              <button
                onClick={() => {
                  setSelectedEmployee(emp);
                  setIsModalOpen(true);
                }}
                className="text-blue-500 hover:bg-blue-100 p-2 rounded-full transition-colors"
                title="View Details"
              >
                <Eye size={20} />
              </button>

              {/* Edit Employee */}
              <button
                onClick={() => navigate(`/employee-edit/${emp._id}`)}
                className="text-green-500 hover:bg-green-100 p-2 rounded-full transition-colors"
                title="Edit Employee"
              >
                <Edit size={20} />
              </button>

              {/* Toggle Status Icon */}
              <button
                onClick={() => handleToggleStatus(emp)}
                className={`p-2 rounded-full transition-colors ${
                  emp.status === "Active"
                    ? "bg-red-500 text-white"
                    : "bg-green-500 text-white"
                }`}
                title={emp.status === "Active" ? "Set Inactive" : "Set Active"}
              >
                {/* Use Eye icon as placeholder; can replace with a different icon */}
                <Eye size={18} />
              </button>

              {/* Delete Employee */}
              <button
                onClick={() => handleEmployeeDelete(emp._id)}
                className="text-red-500 hover:bg-red-100 p-2 rounded-full transition-colors"
                title="Delete Employee"
              >
                <Trash2 size={20} />
              </button>
            </div>
          );
        },
      },
    ],
    [employees],
  );

  // Table setup
  const {
    getTableProps,
    getTableBodyProps,
    headerGroups,
    page,
    prepareRow,
    state,
    setGlobalFilter,
    nextPage,
    previousPage,
    canNextPage,
    canPreviousPage,
    pageOptions,
  } = useTable(
    { columns, data: employees, initialState: { pageSize: 10 } },
    useGlobalFilter,
    useSortBy,
    usePagination,
  );

  const { globalFilter, pageIndex } = state;

  if (loading)
    return <div className="text-center mt-20">Loading employee data...</div>;
  if (error)
    return <div className="text-center mt-20 text-red-500">Error: {error}</div>;

  return (
    <div className="w-full max-w-full mx-auto p-3 sm:p-4 overflow-x-hidden">
      <h2 className="text-2xl sm:text-4xl font-bold mb-6 sm:mb-10 text-center mt-20 sm:mt-24">
        Employee Details
      </h2>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-end gap-4 mb-4">
        <div className="relative w-full lg:w-64">
          <input
            type="text"
            value={globalFilter || ""}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Search records..."
            className="border border-blue-500 p-2 rounded w-full pl-8"
          />
          <FaFilter className="absolute left-2.5 top-3 text-blue-500" />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-3 items-end">
          <div>
            <label htmlFor="startDate" className="block text-sm mb-1">
              Start Date
            </label>
            <input
              type="date"
              id="startDate"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border border-blue-500 p-2 rounded w-full sm:w-36"
            />
          </div>
          <div>
            <label htmlFor="endDate" className="block text-sm mb-1">
              End Date
            </label>
            <input
              type="date"
              id="endDate"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border border-blue-500 p-2 rounded w-full sm:w-36"
            />
          </div>
          <button
            onClick={applyDateFilter}
            className="bg-blue-500 hover:bg-blue-600 transition text-white px-4 sm:px-6 py-2 rounded h-10 text-sm whitespace-nowrap"
          >
            Apply Filter
          </button>
          {isFilterApplied && (
            <button
              onClick={clearFilter}
              className="bg-gray-500 hover:bg-gray-600 transition text-white px-4 sm:px-6 py-2 rounded h-10 text-sm whitespace-nowrap"
            >
              Clear Filter
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={exportToExcel}
            className="flex-1 sm:flex-none justify-center bg-green-500 text-white px-4 sm:px-6 py-2 rounded flex items-center hover:bg-green-600 text-sm sm:text-base whitespace-nowrap"
          >
            <FaFileDownload className="mr-2" /> Export Data
          </button>
          <Link
            to="/employee-form"
            className="flex-1 sm:flex-none justify-center bg-blue-500 text-white px-4 sm:px-6 py-2 rounded flex items-center hover:bg-blue-600 text-sm sm:text-base whitespace-nowrap"
          >
            <FaPlus className="mr-2" /> Add Employee
          </Link>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white shadow-lg rounded-lg border overflow-hidden">
        <div className="overflow-x-auto">
          <table {...getTableProps()} className="w-full table-auto">
          <thead className="bg-[#2563eb] text-white border-b">
            {headerGroups.map((headerGroup) => (
              <tr {...headerGroup.getHeaderGroupProps()}>
                {headerGroup.headers.map((column) => (
                  <th
                    {...column.getHeaderProps(column.getSortByToggleProps())}
                    className="p-4 text-center font-semibold text-white whitespace-nowrap"
                  >
                    <div className="flex items-center justify-center">
                      {column.render("Header")}
                      <span className="ml-1">
                        {column.isSorted
                          ? column.isSortedDesc
                            ? " 🔽"
                            : " 🔼"
                          : ""}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            ))}
          </thead>

          <tbody {...getTableBodyProps()}>
            {page.map((row) => {
              prepareRow(row);
              return (
                <tr
                  {...row.getRowProps()}
                  className="border-b hover:bg-gray-50"
                >
                  {row.cells.map((cell) => (
                    <td
                      {...cell.getCellProps()}
                      className="p-2 text-center whitespace-nowrap"
                    >
                      {cell.render("Cell")}
                    </td>
                  ))}
                </tr>
              );
            })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap gap-2 justify-between items-center p-4 border-t border-gray-100">
          <div>
            Page{" "}
            <strong>
              {pageIndex + 1} of {pageOptions.length}
            </strong>
          </div>
          <div className="space-x-2">
            <button
              onClick={() => previousPage()}
              disabled={!canPreviousPage}
              className="px-4 py-2 bg-blue-500 text-white rounded disabled:opacity-50"
            >
              Previous
            </button>
            <button
              onClick={() => nextPage()}
              disabled={!canNextPage}
              className="px-4 py-2 bg-blue-500 text-white rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <EmployeeDetailsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        employee={selectedEmployee}
      />
    </div>
  );
};

export default EmployeeTable;
