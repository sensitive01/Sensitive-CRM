import React, { useState, useMemo, useEffect } from 'react';
import { useTable, useGlobalFilter, useSortBy, usePagination } from 'react-table';
import { Trash2, Eye } from 'lucide-react';
import { FaFileDownload, FaFilter } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { getTotalExpense,deleteExpenseById  } from '../../api/services/projectServices';

const ExpenseTable = () => {
    const [expenses, setExpenses] = useState([]);
    const [allExpenses, setAllExpenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedExpense, setSelectedExpense] = useState(null);
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [isFilterApplied, setIsFilterApplied] = useState(false);

    const navigate = useNavigate();

    const fetchExpenseData = async () => {
        try {
            const response = await getTotalExpense();
            if (response.status === 200) {
                const expenseData = Array.isArray(response.data) ? response.data : response.data.expenses || [];
                setExpenses(expenseData);
                setAllExpenses(expenseData);
            } else {
                setError('Failed to load expense data');
            }
        } catch (error) {
            setError('Failed to load expense data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchExpenseData();
    }, []);
    const handleEdit = (expenseId) => {
        navigate(`/expense-edit/${expenseId}`);
    };
const handleDelete = async (expenseId) => {
    const confirmDelete = window.confirm("Are you sure you want to delete this expense?");
    if (!confirmDelete) return;

    try {
        await deleteExpenseById(expenseId);

        // UI update without reload
        setExpenses((prevExpenses) =>
            prevExpenses.filter((expense) => expense._id !== expenseId)
        );
        setAllExpenses((prevExpenses) =>
            prevExpenses.filter((expense) => expense._id !== expenseId)
        );
    } catch (error) {
        alert("Failed to delete expense");
        console.error(error);
    }
};

    const handleView = (expense) => {
        setSelectedExpense(expense);
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setSelectedExpense(null);
    };
    const downloadExcel = () => {
        const worksheet = XLSX.utils.json_to_sheet(expenses);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Expenses");
        XLSX.writeFile(workbook, "expenses.xlsx");
    };

    const applyDateFilter = () => {
        if (!startDate || !endDate) {
            alert('Please select both start and end dates.');
            return;
        }
        const start = new Date(startDate);
        const end = new Date(endDate);

        const filteredExpenses = allExpenses.filter((expense) => {
            const expenseDate = new Date(expense.createdAt);
            return expenseDate >= start && expenseDate <= end;
        });

        setExpenses(filteredExpenses);
        setIsFilterApplied(true);
    };

    const clearFilter = () => {
        setStartDate("");
        setEndDate("");
        setIsFilterApplied(false);
        setGlobalFilter("");
        setExpenses(allExpenses);
    };
    const columns = useMemo(() => [
        { Header: 'S.No', accessor: (row, index) => index + 1 },
        { Header: 'Type', accessor: 'type' },
        { Header: 'Project', accessor: 'project' },
        { Header: 'Amount', accessor: 'amount' },
        { Header: 'Notes', accessor: 'notes' },
        {
            Header: 'Attachments',
            accessor: 'attachments',
            Cell: ({ value }) => (
                <div className="flex justify-center items-center">
                    {value ? (
                        <img src={value} alt="Attachment" className="w-10 h-10 object-cover rounded" />
                    ) : (
                        <span>No attachment</span>
                    )}
                </div>
            ),
        },
        {
            Header: 'Created Date & Time',
            accessor: 'createdAt',
            Cell: ({ value }) =>
                value ? (
                    <>
                        {new Date(value).toLocaleDateString('en-GB')}
                       
                        {new Date(value).toLocaleTimeString()}
                    </>
                ) : (
                    'N/A'
                ),
            id: 'created_date_time',
        },
        {
  Header: 'Actions',
  accessor: '_id',
  Cell: ({ row }) => (
    <div className="flex justify-center space-x-3">
      {/* View */}
      <button
        className="text-blue-500 hover:bg-blue-100 p-2 rounded-full"
        title="View Expense"
        onClick={() => handleView(row.original)}
      >
        <Eye size={20} />
      </button>

      {/* Delete */}
      <button
        className="text-red-500 hover:bg-red-100 p-2 rounded-full"
        title="Delete Expense"
        onClick={() => handleDelete(row.original._id)}
      >
        <Trash2 size={20} />
      </button>
    </div>
  ),
}

    ], [expenses]);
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
        pageOptions
    } = useTable(
        {
            columns,
            data: expenses,
            initialState: { pageSize: 10 }
        },
        useGlobalFilter,
        useSortBy,
        usePagination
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
        return (
            <div className="flex justify-center items-center h-screen text-red-500">
                {error}
            </div>
        );
    }

    return (
        <div className="w-full max-w-full mx-auto p-3 sm:p-4 mt-4 sm:mt-6 overflow-x-hidden">
            <h2 className="text-2xl sm:text-4xl font-bold mb-6 sm:mb-10 text-center mt-20 sm:mt-24">
                Expenses Table
            </h2>
            <div className="mt-6 sm:mt-12">
                <div className="flex flex-col lg:flex-row lg:justify-between lg:items-end gap-4 mb-6">
                    <div className="relative w-full lg:w-64">
                        <input
                            type="text"
                            value={globalFilter || ''}
                            onChange={(e) => setGlobalFilter(e.target.value)}
                            placeholder="Search records..."
                            className="border border-blue-500 p-2 rounded w-full pl-8"
                        />
                        <FaFilter className="absolute left-2.5 top-3 text-blue-500" />
                    </div>

                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-3 items-end">
                        <div>
                            <label htmlFor="startDate" className="block text-sm mb-1">Start Date</label>
                            <input
                                type="date"
                                id="startDate"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="border border-blue-500 p-2 rounded w-full sm:w-36"
                            />
                        </div>
                        <div>
                            <label htmlFor="endDate" className="block text-sm mb-1">End Date</label>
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
                                className="bg-gray-500 text-white px-4 sm:px-6 py-2 rounded h-10 text-sm whitespace-nowrap"
                            >
                                Clear Filter
                            </button>
                        )}
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <button
                            onClick={() => navigate('/expense-form')}
                            className="flex-1 sm:flex-none justify-center bg-blue-500 text-white px-4 sm:px-6 py-2 rounded flex items-center hover:bg-blue-600 text-sm sm:text-base whitespace-nowrap"
                        >
                            + Add Expense
                        </button>
                        <button onClick={downloadExcel} className="flex-1 sm:flex-none justify-center bg-green-500 text-white px-4 sm:px-6 py-2 rounded flex items-center hover:bg-green-600 text-sm sm:text-base whitespace-nowrap">
                            <FaFileDownload className="mr-2" /> Export Data
                        </button>
                    </div>
                </div>
                <div className="bg-white shadow-md rounded-lg overflow-hidden">
                    {expenses.length === 0 ? (
                        <p className="text-center p-4">No expense records found.</p>
                    ) : (
                        <>
                           <div className="overflow-x-auto">
                             <table {...getTableProps()} className="w-full">
  <thead className="bg-[#2563eb] text-white border-b">
    {headerGroups.map(headerGroup => (
      <tr {...headerGroup.getHeaderGroupProps()}>
        {headerGroup.headers.map(column => (
          <th
            {...column.getHeaderProps(column.getSortByToggleProps())}
            className="p-4 text-center cursor-pointer"
          >
            <div className="flex items-center justify-center">
              {column.render('Header')}
              <span>
                {column.isSorted
                  ? column.isSortedDesc
                    ? ' 🔽'
                    : ' 🔼'
                  : ''}
              </span>
            </div>
          </th>
        ))}
      </tr>
    ))}
  </thead>

  <tbody {...getTableBodyProps()}>
    {page.map(row => {
      prepareRow(row);
      return (
        <tr
          {...row.getRowProps()}
          className="border-b hover:bg-gray-50 transition-colors"
        >
          {row.cells.map(cell => (
            <td
              {...cell.getCellProps()}
              className="p-4 text-center"
            >
              {cell.render('Cell')}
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
                                        Page <strong>{pageIndex + 1} of {pageOptions.length}</strong>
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
               {isModalOpen && selectedExpense && (
  <div className="fixed inset-0 bg-black/50 flex justify-center items-center z-50">
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl mx-4 overflow-hidden">
      
      {/* HEADER */}
      <div className="flex justify-between items-center px-6 py-4 bg-indigo-600">
        <h2 className="text-2xl font-semibold text-white">Expense Details</h2>
        <button
          onClick={closeModal}
          className="text-white text-2xl font-bold hover:text-gray-200 transition"
        >
          ×
        </button>
      </div>

      {/* BODY */}
      <div className="p-6 space-y-6 text-gray-700">
        <div className="flex flex-col md:flex-row md:space-x-6">
          
          {/* LEFT INFO */}
          <div className="flex-1 space-y-2">
            <p><strong>Type:</strong> {selectedExpense.type}</p>
            <p><strong>Project:</strong> {selectedExpense.project}</p>
            <p><strong>Amount:</strong> ${selectedExpense.amount}</p>
            <p><strong>Note:</strong> {selectedExpense.notes}</p>
            <p><strong>Date:</strong> {new Date(selectedExpense.createdAt).toLocaleDateString('en-GB')}</p>
            <p><strong>Time:</strong> {new Date(selectedExpense.createdAt).toLocaleTimeString()}</p>
          </div>

          {/* RIGHT ATTACHMENT */}
          {selectedExpense.attachments && (
            <div className="mt-4 md:mt-0 flex justify-center items-center">
              <div className="text-center">
                <strong>Attachment</strong>
                <img
                  src={selectedExpense.attachments}
                  alt="Attachment"
                  className="mt-2 w-40 h-40 object-cover rounded-xl border border-gray-200 shadow-sm"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* FOOTER */}
      <div className="px-6 py-4 bg-gray-100 flex justify-end gap-4">
        <button
          onClick={() => handleEdit(selectedExpense._id)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg shadow"
        >
          Edit
        </button>
        <button
          onClick={closeModal}
          className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg shadow"
        >
          Close
        </button>
      </div>
    </div>
  </div>
)}

            </div>
        </div>
    );
};

export default ExpenseTable;