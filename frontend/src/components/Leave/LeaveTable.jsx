import React, { useState, useMemo, useEffect } from "react";
import {
  useTable,
  useGlobalFilter,
  useSortBy,
  usePagination,
} from "react-table";
import { Edit, Trash2 } from "lucide-react";
import { FaPlus, FaFileDownload, FaFilter } from "react-icons/fa";
import { Link } from "react-router-dom";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";

const LeaveTable = () => {
  const [leaves, setLeaves] = useState([]);
  const [allLeaves, setAllLeaves] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isFilterApplied, setIsFilterApplied] = useState(false);
  const [role, setRole] = useState(
    localStorage.getItem("role") || "Superadmin",
  );
  const id = localStorage.getItem("empId");
  const navigate = useNavigate();

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const empId = localStorage.getItem("empId");
        const response = await axios.get(
          `${import.meta.env.VITE_BASE_URL}/project/getallprojects/${empId}`,
        );
        setProjects(response.data); // now projects assigned to this employee
      } catch (err) {
        console.error("Failed to fetch projects:", err);
      }
    };

    fetchProjects();
  }, []);

  useEffect(() => {
    const fetchLeaves = async () => {
      try {
        const today = new Date();
        const firstDayOfCurrentMonth = new Date(
          today.getFullYear(),
          today.getMonth(),
          1,
        );
        const firstDayOfLastMonth = new Date(
          today.getFullYear(),
          today.getMonth() - 1,
          1,
        );
        const formattedStartDate = firstDayOfLastMonth
          .toISOString()
          .split("T")[0];
        const formattedEndDate = today.toISOString().split("T")[0];

        const response = await axios.get(
          `${import.meta.env.VITE_BASE_URL}/leaves/get-all/${id}?startDate=${formattedStartDate}&endDate=${formattedEndDate}`,
        );

        setLeaves(response.data);
        setAllLeaves(response.data); // store all leaves for filtering
      } catch (err) {
        setError("Failed to load leave data");
      } finally {
        setLoading(false);
      }
    };

    fetchLeaves();
  }, [id]);

  const handleStatusChange = async (leaveId, newStatus) => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.put(
        `${import.meta.env.VITE_BASE_URL}/leaves/update-status/${leaveId}`,
        {
          status: newStatus,
          statusChangeDate: new Date().toISOString(),
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.status === 200) {
        setLeaves(
          leaves.map((leave) =>
            leave._id === leaveId
              ? {
                  ...leave,
                  status: newStatus,
                  statusChangeDate: new Date().toISOString(),
                  approvedBy: newStatus === "Approved" ? "Admin" : "",
                }
              : leave,
          ),
        );
        setAllLeaves(
          allLeaves.map((leave) =>
            leave._id === leaveId
              ? {
                  ...leave,
                  status: newStatus,
                  statusChangeDate: new Date().toISOString(),
                  approvedBy: newStatus === "Approved" ? "Admin" : "",
                }
              : leave,
          ),
        );
      }
    } catch (err) {
      console.error("Status Update Error:", err.response || err);
      setError(`Failed to update status: ${err.response?.data?.message || err.message}`);
    }
  };

  const handleDelete = async (leaveId) => {
    if (window.confirm("Are you sure you want to delete this leave?")) {
      try {
        const token = localStorage.getItem("token");
        const response = await axios.delete(
          `${import.meta.env.VITE_BASE_URL}/leaves/delete/${leaveId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (response.status === 200) {
          setLeaves(leaves.filter((leave) => leave._id !== leaveId));
          setAllLeaves(allLeaves.filter((leave) => leave._id !== leaveId));
        }
      } catch (err) {
        console.error("Delete Error:", err.response || err);
        setError(`Failed to delete leave: ${err.response?.data?.message || err.message}`);
      }
    }
  };

  const handleEdit = (leaveId) => {
    navigate(`/leave-edit/${leaveId}`);
  };

  const exportToExcel = () => {
    const exportData = leaves.map((leave, index) => ({
      "S.No": index + 1,
      "Leave ID": leave._id,
      Name: leave.employee,
      "Running Projects": leave.runningProjects,
      "Leave Dates": leave.leaveDates,
      Notes: leave.remarks,
      Status: leave.status,
      "Approved By": leave.approvedBy,
      "Status Change Date": leave.statusChangeDate,
      "Leave Applied On": leave.createdAt,
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Leave Records");
    XLSX.writeFile(
      workbook,
      `Leave_Records_${new Date().toISOString().split("T")[0]}.xlsx`,
    );
  };

  const applyDateFilter = () => {
    if (!startDate || !endDate) {
      alert("Please select both start and end dates.");
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const filteredLeaves = allLeaves.filter((leave) => {
      const leaveDate = new Date(leave.createdAt);
      return leaveDate >= start && leaveDate <= end;
    });

    setLeaves(filteredLeaves);
    setIsFilterApplied(true);
  };

  const clearFilter = () => {
    setStartDate("");
    setEndDate("");
    setIsFilterApplied(false);
    setGlobalFilter("");
    setLeaves(allLeaves);
  };


  const columns = useMemo(() => {
    const baseColumns = [
      {
        Header: "S.No",
        accessor: (row, index) => index + 1,
        Cell: ({ value }) => <span className="whitespace-nowrap">{value}</span>,
      },
      {
        Header: "Employee",
        accessor: "employee",
        Cell: ({ value }) => <span className="whitespace-nowrap">{value}</span>,
      },
      {
        Header: "Category",
        accessor: "leaveCategory",
        Cell: ({ value }) => <span className="whitespace-nowrap">{value}</span>,
      },
      {
        Header: "Leave Type",
        accessor: "leaveType",
        Cell: ({ value }) => <span className="whitespace-nowrap">{value}</span>,
      },
      {
        Header: "Applied Date",
        accessor: (row) =>
          row.createdAt ? (
            <span className="whitespace-nowrap">
              {new Date(row.createdAt).toLocaleDateString("en-GB")}
              <br />
              {new Date(row.createdAt).toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: true,
              })}
            </span>
          ) : (
            "N/A"
          ),
      },
      {
        Header: "Leave / Permission Range",
        accessor: (row) => {
          if (row.leaveCategory === "Leave") {
            return row.startDate && row.endDate ? (
              <div className="text-center">
                <span>
                  {new Date(row.startDate).toLocaleDateString("en-GB")} to{" "}
                  {new Date(row.endDate).toLocaleDateString("en-GB")}
                </span>
              </div>
            ) : (
              "N/A"
            );
          } else if (row.leaveCategory === "Permission") {
            if (row.permissionDate && row.startTime && row.endTime) {
              const permissionDate = new Date(
                row.permissionDate,
              ).toLocaleDateString("en-GB");

              const formatTime = (time) => {
                const [hours, minutes] = time.split(":");
                let formattedHours = parseInt(hours, 10);
                const ampm = formattedHours >= 12 ? "PM" : "AM";
                formattedHours = formattedHours % 12 || 12;
                return `${formattedHours}:${minutes} ${ampm}`;
              };

              return (
                <div className="flex flex-col ">
                  <span>{permissionDate}</span>
                  <span>
                    {formatTime(row.startTime)} to {formatTime(row.endTime)}
                  </span>
                </div>
              );
            }
            return "N/A";
          }
          return "N/A";
        },
      },
      {
        Header: "Notes",
        accessor: "remarks",
        Cell: ({ value }) => (
          <div className="w-[300px] break-words whitespace-pre-wrap overflow-hidden max-h-[30rem]">
            {value}
          </div>
        ),
      },
      {
        Header: "Attachment",
        accessor: "attachment",
        Cell: ({ value }) => (
          <div className="whitespace-nowrap">
            {value ? (
              <img
                src={value}
                alt="Attachment"
                className="w-12 h-12 object-cover rounded"
              />
            ) : (
              "No attachment"
            )}
          </div>
        ),
      },
      {
        Header: "Status",
        accessor: "status",
        Cell: ({ row }) => (
          <select
            value={row.original.status}
            onChange={(e) =>
              role === "Superadmin" &&
              handleStatusChange(row.original._id, e.target.value)
            }
            disabled={role !== "Superadmin"}
            className={`whitespace-nowrap px-3 py-1 rounded text-sm border ${
              row.original.status === "Approved"
                ? "bg-green-100 text-green-800 border-green-200"
                : row.original.status === "Pending"
                  ? "bg-yellow-100 text-yellow-800 border-yellow-200"
                  : "bg-red-100 text-red-800 border-red-200"
            }, ${role !== "Superadmin" ? "opacity-50 cursor-not-allowed" : "hover:bg-blue-600"}`}
          >
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        ),
      },

      {
        Header: "Running Projects",
        Cell: ({ row }) => {
          // ❌ Approved leave → hide projects
          if (row.original.status === "Approved") {
            return <span>-</span>;
          }

          const employeeName = row.original.employee?.trim().toLowerCase();

          const runningProjects = projects.filter((project) =>
            project.additionalDetails?.some(
              (detail) =>
                detail.assignedTo?.trim().toLowerCase() === employeeName &&
                ["Pending", "In Progress"].includes(detail.status),
            ),
          );

          const projectNames = runningProjects.flatMap(
            (project) =>
              project.projectDetails?.map((p) => p.projectName) || [],
          );

          return (
            <span>
              {projectNames.length ? projectNames.join(", ") : "No projects"}
            </span>
          );
        },
      },

      {
        Header: "Approved By",
        accessor: "approvedBy",
        Cell: ({ row }) => (
          <span className="whitespace-nowrap">
            {row.original.status === "Approved" ? "Admin" : ""}
          </span>
        ),
      },
      {
        Header: "Approved Date & Time",
        accessor: (row) =>
          row.status === "Approved" && row.statusChangeDate ? (
            <span className="whitespace-nowrap">
              {new Date(row.statusChangeDate).toLocaleDateString("en-GB")}
              <br />
              {new Date(row.statusChangeDate).toLocaleTimeString("en-GB", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: true,
              })}
            </span>
          ) : (
            ""
          ),
      },
    ];

    if (role !== "Superadmin") {
      baseColumns.push({
        Header: "Actions",
        accessor: "_id",
        Cell: ({ row }) => {
          const isApproved = row.original.status === "Approved";

          return (
            <div className="flex justify-center space-x-2">
              {/* Edit Button */}
              <button
                className={`p-2 rounded-full transition-colors ${
                  isApproved
                    ? "text-gray-400 cursor-not-allowed"
                    : "text-green-500 hover:bg-green-100"
                }`}
                title={
                  isApproved ? "Approved leave cannot be edited" : "Edit Leave"
                }
                onClick={() => !isApproved && handleEdit(row.original._id)}
                disabled={isApproved}
              >
                <Edit size={20} />
              </button>

              {/* Delete Button */}
              <button
                className={`p-2 rounded-full transition-colors ${
                  isApproved
                    ? "text-gray-400 cursor-not-allowed"
                    : "text-red-500 hover:bg-red-100"
                }`}
                title={
                  isApproved
                    ? "Approved leave cannot be deleted"
                    : "Delete Leave"
                }
                onClick={() => !isApproved && handleDelete(row.original._id)}
                disabled={isApproved}
              >
                <Trash2 size={20} />
              </button>
            </div>
          );
        },
      });
    }
    return baseColumns;
  }, [role, projects]);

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
    {
      columns,
      data: leaves,
      initialState: { pageSize: 10 },
    },
    useGlobalFilter,
    useSortBy,
    usePagination,
  );

  const { globalFilter, pageIndex } = state;

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="flex justify-center items-center h-screen">
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-500"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center h-screen text-red-500">
        {error}
      </div>
    );
  }

  return (
    <div className="w-full max-w-full mx-auto p-3 sm:p-4 overflow-x-hidden">
      <h2 className="text-2xl sm:text-4xl font-bold mb-6 sm:mb-10 text-center mt-20 sm:mt-24">
        Leave Details
      </h2>

      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-end gap-4 mb-4">
        {/* Left: Search */}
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

        {/* Center: Date Filter */}
        {role === "Superadmin" && (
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
              className="bg-blue-500 text-white px-4 sm:px-6 py-2 rounded h-10 text-sm whitespace-nowrap"
            >
              Apply Filter
            </button>
            {(isFilterApplied || globalFilter) && (
              <button
                onClick={clearFilter}
                className="bg-gray-500 hover:bg-gray-600 transition text-white px-4 sm:px-6 py-2 rounded h-10 text-sm whitespace-nowrap"
              >
                Clear Filter
              </button>
            )}
          </div>
        )}

        {/* Right: Export + Add Leave */}
        <div className="flex flex-wrap gap-3">
          {role === "Superadmin" && (
            <button
              onClick={exportToExcel}
              className="flex-1 sm:flex-none justify-center bg-green-500 text-white px-4 sm:px-6 py-2 rounded flex items-center hover:bg-green-600 text-sm sm:text-base whitespace-nowrap"
            >
              <FaFileDownload className="mr-2" />
              Export Data
            </button>
          )}

          <Link
            to="/leave"
            className="flex-1 sm:flex-none justify-center bg-blue-500 text-white px-4 sm:px-6 py-2 rounded flex items-center hover:bg-blue-600 text-sm sm:text-base whitespace-nowrap"
          >
            <FaPlus className="mr-2" />
            Add Leave
          </Link>
        </div>
      </div>

      <div className="bg-white shadow-md rounded-lg overflow-hidden">
        {leaves.length === 0 ? (
          <p className="text-center p-4">No leave records found.</p>
        ) : (
          <>
            <div className="overflow-x-auto max-h-[65vh]">
              <table {...getTableProps()} className="w-full text-center">
              <thead className="bg-[#2563eb] text-white border-b sticky top-0 z-10">
                {headerGroups.map((headerGroup) => (
                  <tr {...headerGroup.getHeaderGroupProps()}>
                    {headerGroup.headers.map((column) => (
                      <th
                        {...column.getHeaderProps(
                          column.getSortByToggleProps(),
                        )}
                        className="p-4 cursor-pointer whitespace-nowrap text-center"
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
                      className="border-b hover:bg-gray-50 transition-colors"
                    >
                      {row.cells.map((cell) => (
                        <td
                          {...cell.getCellProps()}
                          className={`p-4 text-center ${
                            row.original.status === "Approved"
                              ? "bg-green-100"
                              : row.original.status === "Pending"
                                ? "bg-yellow-50"
                                : "bg-red-50"
                          }`}
                        >
                          <div className="flex items-center justify-center">
                            {cell.render("Cell")}
                          </div>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-2 justify-between items-center p-4 border-t border-gray-100">
              <div>
                <span>
                  Page{" "}
                  <strong>
                    {pageIndex + 1} of {pageOptions.length}
                  </strong>
                </span>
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
          </>
        )}
      </div>
    </div>
  );
};

export default LeaveTable;
