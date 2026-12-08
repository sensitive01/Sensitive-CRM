import React, { useState, useMemo, useEffect } from "react";
import { Edit, Trash2 } from "lucide-react";
import { FaPlus, FaFileDownload, FaFilter } from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import * as XLSX from "xlsx";
import {
  useTable,
  useGlobalFilter,
  useSortBy,
  usePagination,
} from "react-table";

const ClientTable = () => {
  const [clients, setClients] = useState([]);
  const [allClients, setAllClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isFilterApplied, setIsFilterApplied] = useState(false);
  const navigate = useNavigate();

  const fetchClients = async () => {
    try {
      setLoading(true);
      const response = await axios.get(
        `${import.meta.env.VITE_BASE_URL}/clients/get-all`,
      );
      setClients(response.data);
      setAllClients(response.data);
    } catch (err) {
      setError("Failed to load client data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const handleDelete = async (clientId) => {
    if (window.confirm("Are you sure you want to delete this client?")) {
      try {
        const response = await axios.delete(
          `${import.meta.env.VITE_BASE_URL}/clients/delete/${clientId}`,
        );
        if (response.status === 200) {
          setClients(clients.filter((client) => client._id !== clientId));
          setAllClients(allClients.filter((client) => client._id !== clientId));
        }
      } catch (err) {
        setError("Failed to delete client");
      }
    }
  };

  const handleEdit = (clientId) => {
    navigate(`/client-edit/${clientId}`);
  };

  const exportToExcel = () => {
    const exportData = clients.map((client, index) => ({
      "S.No": index + 1,
      Organization: client.organization,
      "Contact Person": client.contactPerson,
      "Contact Number": client.contactNumber,
      "Alternate Contact": client.alternateContact,
      "Email ID": client.emailId,
      "Alternate Mail ID": client.alternateMailId,
      "Business Category": client.businessCategory,
      "Office Location": `${client.officeLocation.addressLine}, ${client.officeLocation.area}, ${client.officeLocation.city}, ${client.officeLocation.state} - ${client.officeLocation.pincode}`,
      "Registered Address": `${client.registeredAddress.addressLine}, ${client.registeredAddress.area}, ${client.registeredAddress.city}, ${client.registeredAddress.state} - ${client.registeredAddress.pincode}`,
      Status: client.status,
      "Created Date-Time": new Date(client.createdAt).toLocaleString(),
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Client Records");
    XLSX.writeFile(
      workbook,
      `Client_Records_${new Date().toISOString().split("T")[0]}.xlsx`,
    );
  };

  const applyDateFilter = () => {
    if (!startDate || !endDate) {
      alert("Please select both start and end dates.");
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const filteredClients = allClients.filter((client) => {
      const clientDate = new Date(client.createdAt);
      return clientDate >= start && clientDate <= end;
    });

    setClients(filteredClients);
    setIsFilterApplied(true);
  };

  const clearFilter = () => {
    setStartDate("");
    setEndDate("");
    setIsFilterApplied(false);
    setGlobalFilter("");
    setClients(allClients);
  };

  const columns = useMemo(
    () => [
      { Header: "S.No", accessor: (row, index) => index + 1 },
      { Header: "Organization", accessor: "organization" },
      { Header: "Contact Person", accessor: "contactPerson" },
      {
        Header: "Contact",
        accessor: "contactNumber",
        Cell: ({ value, row }) => (
          <div className="text-center">
            <div>{value}</div>
            {row.original.alternateContact && (
              <div className="text-gray-700 text-sm mt-1">
                {row.original.alternateContact}
              </div>
            )}
          </div>
        ),
      },
      {
        Header: "Email ID",
        accessor: "emailId",
        Cell: ({ value, row }) => (
          <div className="text-center">
            <div>{value}</div>
            {row.original.alternateMailId && (
              <div className="text-gray-700 text-sm mt-1">
                {row.original.alternateMailId}
              </div>
            )}
          </div>
        ),
      },
      {
        Header: "Category",
        accessor: "businessCategory",
        Cell: ({ value }) => <div className="text-center">{value}</div>,
      },
      {
        Header: "Office Location",
        accessor: "officeLocation",
        Cell: ({ value }) => (
          <div className="text-center">{`${value.addressLine}, ${value.area}, ${value.city}, ${value.state} - ${value.pincode}`}</div>
        ),
      },
      {
        Header: "Registered Address",
        accessor: "registeredAddress",
        Cell: ({ value }) => (
          <div className="text-center">{`${value.addressLine}, ${value.area}, ${value.city}, ${value.state} - ${value.pincode}`}</div>
        ),
      },
      {
        Header: "Status",
        accessor: "status",
        Cell: ({ row }) => {
          const statusColors = {
            Pending: "bg-yellow-300 text-yellow-900",
            "In-Process": "bg-blue-300 text-blue-900",
            Completed: "bg-green-300 text-green-900",
          };

          const handleStatusChange = async (e) => {
            const newStatus = e.target.value;
            try {
              await axios.put(
                `${import.meta.env.VITE_BASE_URL}/clients/update-status/${row.original._id}`,
                { status: newStatus },
              );
              row.original.status = newStatus;
              setClients((prev) =>
                prev.map((client) =>
                  client._id === row.original._id
                    ? { ...client, status: newStatus }
                    : client,
                ),
              );
            } catch (err) {
              alert("Failed to update status");
            }
          };

          return (
            <div className="flex justify-center">
              <select
                value={row.original.status || ""}
                onChange={handleStatusChange}
                className={`px-2 py-1 rounded ${statusColors[row.original.status] || "bg-gray-200"}`}
              >
                <option value="" disabled>
                  Select status
                </option>
                <option value="Pending">Pending</option>
                <option value="In-Process">In-Process</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          );
        },
      },
      {
        Header: "Created At",
        accessor: "createdAt",
        Cell: ({ value }) => (
          <div className="text-center">{new Date(value).toLocaleString()}</div>
        ),
      },
      {
        Header: "Actions",
        accessor: "_id",
        Cell: ({ row }) => (
          <div className="flex justify-center space-x-2">
            <button
              className="text-green-500 hover:bg-green-100 p-2 rounded-full transition-colors"
              onClick={() => handleEdit(row.original._id)}
            >
              <Edit size={20} />
            </button>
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
    [clients],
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
      data: clients,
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
  if (error) return <div>{error}</div>;

  return (
    <div className="w-full max-w-full mx-auto p-3 sm:p-4 overflow-x-hidden">
      <h2 className="text-2xl sm:text-4xl font-bold mb-6 sm:mb-10 text-center mt-20 sm:mt-24">
        Clients Details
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

        <div className="flex flex-wrap gap-3">
          <button
            onClick={exportToExcel}
            className="flex-1 sm:flex-none justify-center bg-green-500 text-white px-4 sm:px-6 py-2 rounded flex items-center hover:bg-green-600 text-sm sm:text-base whitespace-nowrap"
          >
            <FaFileDownload className="mr-2" /> Export Data
          </button>
          <Link
            to="/client-form"
            className="flex-1 sm:flex-none justify-center bg-blue-500 text-white px-4 sm:px-6 py-2 rounded flex items-center hover:bg-blue-600 text-sm sm:text-base whitespace-nowrap"
          >
            <FaPlus className="mr-2" /> Add Client
          </Link>
        </div>
      </div>

      <div className="bg-white shadow-md rounded-lg overflow-hidden">
        {clients.length === 0 ? (
          <p className="text-center p-4">No client records found.</p>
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
                        <div className="flex justify-center items-center">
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

                  const rowBg =
                    {
                      Pending: "bg-yellow-200",
                      "In-Process": "bg-blue-200",
                      Completed: "bg-green-200",
                    }[row.original.status] || "";

                  return (
                    <tr
                      {...row.getRowProps()}
                      className={`${rowBg} border-b hover:bg-gray-50 transition-colors`}
                    >
                      {row.cells.map((cell) => (
                        <td
                          {...cell.getCellProps()}
                          className="p-4 text-center"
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

export default ClientTable;
