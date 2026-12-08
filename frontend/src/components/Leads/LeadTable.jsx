import React, { useState, useMemo, useEffect } from "react";
import { Edit, Trash2 } from "lucide-react";
import { FaPlus, FaFileDownload, FaFilter } from "react-icons/fa";
import { Link } from "react-router-dom";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  useTable,
  useGlobalFilter,
  useSortBy,
  usePagination,
} from "react-table";

const LeadTable = () => {
  const [leads, setLeads] = useState([]);
  const [allLeads, setAllLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isFilterApplied, setIsFilterApplied] = useState(false);
  const [role, setRole] = useState(
    localStorage.getItem("role") || "Superadmin",
  );
  const navigate = useNavigate();

  useEffect(() => {
    const fetchLeads = async () => {
      try {
        const response = await axios.get(
          `${import.meta.env.VITE_BASE_URL}/leads/get-all`,
        );
        setLeads(response.data);
        setAllLeads(response.data);
      } catch (err) {
        console.error("Error fetching leads:", err);
        setError("Failed to load lead data");
      } finally {
        setLoading(false);
      }
    };
    fetchLeads();
  }, []);

  const handleDelete = async (leadId) => {
    if (window.confirm("Are you sure you want to delete this lead?")) {
      try {
        const response = await axios.delete(
          `${import.meta.env.VITE_BASE_URL}/leads/delete/${leadId}`,
        );
        if (response.status === 200) {
          setLeads(leads.filter((lead) => lead._id !== leadId));
          setAllLeads(allLeads.filter((lead) => lead._id !== leadId));
        }
      } catch (err) {
        console.error("Error deleting lead:", err);
        setError("Failed to delete lead");
      }
    }
  };
  const handleEdit = (leadId) => {
    navigate(`/lead-edit/${leadId}`);
  };
  const exportToExcel = () => {
    const exportData = leads.map((lead, index) => ({
      "S.No": index + 1,
      Name: lead.name,
      Contact: lead.contact,
      Email: lead.email,
      Requirements: lead.requirements,
      Company: lead.company,
      Location: lead.location,
      Links: lead.links,
      Comments: lead.comments,
      Status: lead.status,
      "Created Date-Time": new Date(lead.createdAt).toLocaleString(),
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Lead Records");
    XLSX.writeFile(
      workbook,
      `Lead_Records_${new Date().toISOString().split("T")[0]}.xlsx`,
    );
  };

  const applyDateFilter = () => {
    if (!startDate || !endDate) {
      alert("Please select both start and end dates.");
      return;
    }

    // Convert dates to Date objects for comparison
    const start = new Date(startDate.split("/").reverse().join("/"));
    const end = new Date(endDate.split("/").reverse().join("/"));

    const filteredLeads = allLeads.filter((lead) => {
      const leadDateParts = lead.createdAt.split("/");
      const leadDate = new Date(
        `20${leadDateParts[2]}-${leadDateParts[1]}-${leadDateParts[0]}`,
      );

      return leadDate >= start && leadDate <= end;
    });

    setLeads(filteredLeads);
    setIsFilterApplied(true);
  };

  const clearFilter = () => {
    setStartDate("");
    setEndDate("");
    setIsFilterApplied(false);
    setGlobalFilter("");
    setLeads(allLeads);
  };


  const columns = useMemo(
    () => [
      { Header: "S.No", accessor: (row, index) => index + 1 },
      { Header: "Name", accessor: "name" },
      { Header: "Contact", accessor: "contact" },
      { Header: "Email", accessor: "email" },
      { Header: "Requirements", accessor: "requirements" },
      { Header: "Company", accessor: "company" },
      { Header: "Location", accessor: "location" },
      { Header: "Links", accessor: "links" },
      { Header: "Comments", accessor: "comments" },
      { Header: "Status", accessor: "status" },
      {
        Header: "Created Date & Time",
        accessor: "createdAt",
        Cell: ({ value }) =>
          value ? (
            <>
              {new Date(value).toLocaleDateString("en-GB")}
              <br />
              {new Date(value).toLocaleTimeString()}
            </>
          ) : (
            "N/A"
          ),
        id: "created_date_time",
      },
      {
        Header: "Update Log",
        accessor: "updateLog",
        Cell: ({ row }) => (
          // <Link
          //     to={`/lead-edit/${row.original._id}`} // Link to Update Log page with leadId
          //     className="text-center truncate hover:bg-blue-600 mt-4 px-4 py-2 bg-blue-500 text-white rounded"
          // >
          //     Update Log
          // </Link>
          <button
            className="text-center truncate hover:bg-blue-600 mt-4 px-4 py-2 bg-blue-500 text-white rounded"
            onClick={() => handleEdit(row.original._id)}
          >
            Update Log
          </button>
        ),
      },

      {
        Header: "Actions",
        accessor: "_id",
        Cell: ({ row }) => (
          <div className="flex justify-center space-x-2">
            <button
              className="text-red-500 hover:bg-red-100 p-2 rounded-full transition-colors"
              onClick={() => handleDelete(row.original._id)}
            >
              <Trash2 size={20} />
            </button>
          </div>
        ),
      },
    ],
    [leads],
  );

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
      data: leads,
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
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return <div>{error}</div>;
  }

  return (
    <div className="w-full max-w-full mx-auto p-3 sm:p-4 overflow-x-hidden">
      <h2 className="text-2xl sm:text-4xl font-bold mb-6 sm:mb-10 text-center mt-20 sm:mt-24">
        Enquiries Details
      </h2>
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
        <div className="flex flex-wrap gap-3">
          {role === "Superadmin" && (
            <button
              onClick={exportToExcel}
              className="flex-1 sm:flex-none justify-center bg-green-500 text-white px-4 sm:px-6 py-2 rounded flex items-center hover:bg-green-600 text-sm sm:text-base whitespace-nowrap"
            >
              <FaFileDownload className="mr-2" /> Export Data
            </button>
          )}
          <Link
            to="/lead-form"
            className="flex-1 sm:flex-none justify-center bg-blue-500 text-white px-4 sm:px-6 py-2 rounded flex items-center hover:bg-blue-600 text-sm sm:text-base whitespace-nowrap"
          >
            <FaPlus className="mr-2" /> Add Lead
          </Link>
        </div>
      </div>

      <div className="bg-white shadow-md rounded-lg overflow-hidden">
        {leads.length === 0 ? (
          <p className="text-center p-4">No lead records found.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table {...getTableProps()} className="w-full">
              <thead className="bg-[#2563eb] text-white border-b">
                {headerGroups.map((headerGroup) => (
                  <tr {...headerGroup.getHeaderGroupProps()}>
                    {headerGroup.headers.map((column) => (
                      <th
                        {...column.getHeaderProps(
                          column.getSortByToggleProps(),
                        )}
                        className="p-4 text-center cursor-pointer whitespace-nowrap"
                      >
                        <div className="flex items-center justify-center">
                          {column.render("Header")}
                          <span>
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
                          className="p-4 text-center whitespace-nowrap"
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

export default LeadTable;
