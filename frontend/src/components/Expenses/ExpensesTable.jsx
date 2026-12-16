import React, { useState, useMemo, useEffect } from 'react';
import { useTable, useGlobalFilter, useSortBy, usePagination } from 'react-table';
import { Trash2, Eye, Search, Plus, Download, Calendar, X, ChevronLeft, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown, Receipt } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { getTotalExpense, deleteExpenseById } from '../../api/services/projectServices';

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
        {
            Header: 'S.No',
            accessor: (row, index) => index + 1,
            Cell: ({ value }) => <span className="text-slate-500 font-medium">{value}</span>,
        },
        {
            Header: 'Type',
            accessor: 'type',
            Cell: ({ value }) => (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
                    {value || '—'}
                </span>
            ),
        },
        {
            Header: 'Project',
            accessor: 'project',
            Cell: ({ value }) => <span className="font-medium text-slate-800">{value || '—'}</span>,
        },
        {
            Header: 'Amount',
            accessor: 'amount',
            Cell: ({ value }) => (
                <span className="font-semibold text-slate-900 tabular-nums">
                    ${Number(value || 0).toLocaleString()}
                </span>
            ),
        },
        {
            Header: 'Notes',
            accessor: 'notes',
            Cell: ({ value }) => (
                <span className="text-slate-600 text-sm max-w-[200px] truncate block mx-auto" title={value}>
                    {value || '—'}
                </span>
            ),
        },
        {
            Header: 'Attachments',
            accessor: 'attachments',
            Cell: ({ value }) => (
                <div className="flex justify-center items-center">
                    {value ? (
                        <img
                            src={value}
                            alt="Attachment"
                            className="w-10 h-10 object-cover rounded-lg border border-slate-200 shadow-sm hover:scale-110 transition-transform"
                        />
                    ) : (
                        <span className="text-xs text-slate-400 italic">None</span>
                    )}
                </div>
            ),
        },
        {
            Header: 'Created Date & Time',
            accessor: 'createdAt',
            Cell: ({ value }) =>
                value ? (
                    <div className="flex flex-col items-center text-xs">
                        <span className="font-medium text-slate-700">
                            {new Date(value).toLocaleDateString('en-GB')}
                        </span>
                        <span className="text-slate-400">
                            {new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                    </div>
                ) : (
                    <span className="text-slate-400">N/A</span>
                ),
            id: 'created_date_time',
        },
        {
            Header: 'Actions',
            accessor: '_id',
            Cell: ({ row }) => (
                <div className="flex justify-center items-center gap-1.5">
                    <button
                        className="text-slate-500 hover:text-blue-600 hover:bg-blue-50 p-2 rounded-lg transition-colors"
                        title="View Expense"
                        onClick={() => handleView(row.original)}
                    >
                        <Eye size={18} />
                    </button>
                    <button
                        className="text-slate-500 hover:text-red-600 hover:bg-red-50 p-2 rounded-lg transition-colors"
                        title="Delete Expense"
                        onClick={() => handleDelete(row.original._id)}
                    >
                        <Trash2 size={18} />
                    </button>
                </div>
            ),
        },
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
        <div className="min-h-screen bg-slate-50/60 pt-20 sm:pt-24 pb-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Page Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                            Expenses
                        </h1>
                        <p className="text-sm text-slate-500 mt-1">
                            Track, filter, and manage all recorded expenses
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            onClick={() => navigate('/expense-form')}
                            className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-xl shadow-sm transition-all text-sm"
                        >
                            <Plus size={18} />
                            Add Expense
                        </button>
                        <button
                            onClick={downloadExcel}
                            className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-4 py-2.5 rounded-xl shadow-sm transition-all text-sm"
                        >
                            <Download size={17} />
                            Export Data
                        </button>
                    </div>
                </div>

                {/* Filter & Search Toolbar */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4">
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                        {/* Search */}
                        <div className="relative w-full lg:w-72">
                            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={globalFilter || ''}
                                onChange={(e) => setGlobalFilter(e.target.value)}
                                placeholder="Search records..."
                                className="w-full h-10 pl-10 pr-4 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                            />
                        </div>

                        {/* Date Filters */}
                        <div className="flex flex-wrap items-end gap-3">
                            <div>
                                <label htmlFor="startDate" className="block text-xs font-medium text-slate-500 mb-1">
                                    Start Date
                                </label>
                                <div className="relative">
                                    <input
                                        type="date"
                                        id="startDate"
                                        value={startDate}
                                        onChange={(e) => setStartDate(e.target.value)}
                                        className="h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                                    />
                                </div>
                            </div>
                            <div>
                                <label htmlFor="endDate" className="block text-xs font-medium text-slate-500 mb-1">
                                    End Date
                                </label>
                                <div className="relative">
                                    <input
                                        type="date"
                                        id="endDate"
                                        value={endDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        className="h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                                    />
                                </div>
                            </div>
                            <button
                                onClick={applyDateFilter}
                                className="h-10 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-xl transition-colors whitespace-nowrap"
                            >
                                Apply Filter
                            </button>
                            {(isFilterApplied || globalFilter) && (
                                <button
                                    onClick={clearFilter}
                                    className="h-10 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-xl transition-colors whitespace-nowrap"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Table Card */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    {expenses.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                                <Receipt size={24} />
                            </div>
                            <p className="text-slate-700 font-medium">No expense records found</p>
                            <p className="text-slate-400 text-sm mt-1">Try adjusting your search or date filters.</p>
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table {...getTableProps()} className="w-full text-left border-collapse">
                                    <thead className="bg-slate-50/80 border-b border-slate-200">
                                        {headerGroups.map(headerGroup => (
                                            <tr {...headerGroup.getHeaderGroupProps()}>
                                                {headerGroup.headers.map(column => (
                                                    <th
                                                        {...column.getHeaderProps(column.getSortByToggleProps())}
                                                        className="px-4 py-3.5 text-center text-xs font-semibold text-slate-600 uppercase tracking-wider cursor-pointer select-none hover:text-slate-900 transition-colors"
                                                    >
                                                        <div className="flex items-center justify-center gap-1.5">
                                                            {column.render('Header')}
                                                            <span className="text-slate-400">
                                                                {column.isSorted ? (
                                                                    column.isSortedDesc ? <ArrowDown size={13} /> : <ArrowUp size={13} />
                                                                ) : (
                                                                    <ArrowUpDown size={13} className="opacity-40" />
                                                                )}
                                                            </span>
                                                        </div>
                                                    </th>
                                                ))}
                                            </tr>
                                        ))}
                                    </thead>

                                    <tbody {...getTableBodyProps()} className="divide-y divide-slate-100">
                                        {page.map(row => {
                                            prepareRow(row);
                                            return (
                                                <tr
                                                    {...row.getRowProps()}
                                                    className="hover:bg-slate-50/80 transition-colors"
                                                >
                                                    {row.cells.map(cell => (
                                                        <td
                                                            {...cell.getCellProps()}
                                                            className="px-4 py-3.5 text-center text-sm"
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

                            {/* Pagination */}
                            <div className="flex flex-wrap gap-3 justify-between items-center px-5 py-4 bg-slate-50/50 border-t border-slate-200/80">
                                <span className="text-sm text-slate-600">
                                    Page <strong className="font-semibold text-slate-900">{pageIndex + 1}</strong> of{' '}
                                    <strong className="font-semibold text-slate-900">{pageOptions.length}</strong>
                                </span>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => previousPage()}
                                        disabled={!canPreviousPage}
                                        className="inline-flex items-center gap-1 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    >
                                        <ChevronLeft size={16} />
                                        Previous
                                    </button>
                                    <button
                                        onClick={() => nextPage()}
                                        disabled={!canNextPage}
                                        className="inline-flex items-center gap-1 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                    >
                                        Next
                                        <ChevronRight size={16} />
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>

                {/* Expense Details Modal */}
                {isModalOpen && selectedExpense && (
                    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">
                        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-100">
                            {/* HEADER */}
                            <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 bg-slate-50/80">
                                <h2 className="text-lg font-semibold text-slate-900">Expense Details</h2>
                                <button
                                    onClick={closeModal}
                                    className="text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 p-1.5 rounded-lg transition-colors"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {/* BODY */}
                            <div className="p-6">
                                <div className="flex flex-col md:flex-row gap-6">
                                    {/* LEFT INFO */}
                                    <div className="flex-1 grid grid-cols-2 gap-4 text-sm">
                                        <div>
                                            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Type</p>
                                            <p className="mt-1 font-medium text-slate-900">{selectedExpense.type || '—'}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Project</p>
                                            <p className="mt-1 font-medium text-slate-900">{selectedExpense.project || '—'}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Amount</p>
                                            <p className="mt-1 font-semibold text-slate-900 text-base">${selectedExpense.amount}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Date & Time</p>
                                            <p className="mt-1 text-slate-700">
                                                {new Date(selectedExpense.createdAt).toLocaleDateString('en-GB')}{' '}
                                                <span className="text-slate-400">
                                                    {new Date(selectedExpense.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </p>
                                        </div>
                                        <div className="col-span-2">
                                            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Notes</p>
                                            <p className="mt-1 text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100">
                                                {selectedExpense.notes || 'No notes provided.'}
                                            </p>
                                        </div>
                                    </div>

                                    {/* RIGHT ATTACHMENT */}
                                    {selectedExpense.attachments && (
                                        <div className="flex flex-col items-center justify-center md:border-l md:border-slate-100 md:pl-6">
                                            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">Attachment</p>
                                            <img
                                                src={selectedExpense.attachments}
                                                alt="Attachment"
                                                className="w-40 h-40 object-cover rounded-xl border border-slate-200 shadow-sm"
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* FOOTER */}
                            <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex justify-end gap-3">
                                <button
                                    onClick={closeModal}
                                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
                                >
                                    Close
                                </button>
                                <button
                                    onClick={() => handleEdit(selectedExpense._id)}
                                    className="px-5 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors"
                                >
                                    Edit Expense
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