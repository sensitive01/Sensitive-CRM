import React, { useState, useEffect, Suspense, lazy } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import Topbar from "./components/Topbar/Topbar";
import LoginPage from "./components/Login/Login";
import Preloader from "./components/preloader/Preloader";

const Dashboard = lazy(() => import("./components/Dashboard/Dashboard"));
const Schedules = lazy(() => import("./components/Schedules/Schedules"));
const EmployeeTable = lazy(() => import("./components/Employee/EmployeeTable"));
const Employee = lazy(() => import("./components/Employee/Employee"));
const SignUp = lazy(() => import("./assets/SignUp"));
const TaskList = lazy(() => import("./components/Task/Task"));
const ProjectManager = lazy(() => import("./components/Project/Project"));
const ClientTable = lazy(() => import("./components/Client/ClientTable"));
const Client = lazy(() => import("./components/Client/Client"));
const AttendanceTable = lazy(() => import("./components/AttendanceTable/AttendanceTable"));
const EmployeeAttendance = lazy(() => import("./components/AttendanceTable/EmployeeAttendance"));
const Leave = lazy(() => import("./components/Leave/Leave"));
const LeaveTable = lazy(() => import("./components/Leave/LeaveTable"));
const TaskForm = lazy(() => import("./components/Task/TaskForm"));
const ProjectForm = lazy(() => import("./components/Project/ProjectForm"));
const ClientEdit = lazy(() => import("./components/Client/ClientEdit"));
const LeaveEdit = lazy(() => import("./components/Leave/LeaveEdit"));
const EmployeeEdit = lazy(() => import("./components/Employee/EmployeeEdit"));
const AdminForm = lazy(() => import("./components/Admin/AdminForm"));
const TaskEdit = lazy(() => import("./components/Task/TaskEdit"));
const TaskDetail = lazy(() => import("./components/Task/TaskDetail"));
const ProjectEdit = lazy(() => import("./components/Project/ProjectEdit"));
const LeadForm = lazy(() => import("./components/Leads/Leads"));
const LeadTable = lazy(() => import("./components/Leads/LeadTable"));
const DailyLeads = lazy(() => import("./components/Leads/DailyLeads"));
const LeadEdit = lazy(() => import("./components/Leads/LeadEdit"));
const Payments = lazy(() => import("./components/Payments/Payments"));
const PaymentTable = lazy(() => import("./components/Payments/PaymentTable"));
const Expenses = lazy(() => import("./components/Expenses/Expenses"));
const ExpenseTable = lazy(() => import("./components/Expenses/ExpensesTable"));
const ExpensesEdit = lazy(() => import("./components/Expenses/ExpensesEdit"));
const PaymentEdit = lazy(() => import("./components/Payments/PaymentEdit"));
const AdjustmentTable = lazy(() => import("./components/Adjustment/AdjustmentTable"));
const Adjustment = lazy(() => import("./components/Adjustment/Adjustment"));
const AdjustmentEdit = lazy(() => import("./components/Adjustment/AdjustmentEdit"));
const MoM = lazy(() => import("./components/MoM/MoM"));
const BlogPage = lazy(() => import("./components/MoM/BlogPage"));
const MoMEdit = lazy(() => import("./components/MoM/MoMEdit"));
const PayrollEmployee = lazy(() => import("./components/PayrollEmployee/PayrollEmployee"));
const PayrollForm = lazy(() => import("./components/PayrollEmployee/PayrollForm"));
const QuotationForm = lazy(() => import("./components/Quotations/Quotations"));
const QuotationTable = lazy(() => import("./components/Quotations/Quotationstable"));
const QuotationEdit = lazy(() => import("./components/Quotations/QuotationsEdit"));
const SearchResults = lazy(() => import("./components/SearchResults/SearchResults"));
const SearchLeads = lazy(() => import("./components/SearchLeads/SearchLeads"));
const Requirements = lazy(() => import("./components/Requirements/Requirements"));
const RequirementsForm = lazy(() => import("./components/Requirements/RequirementsForm"));
const Preview = lazy(() => import("./components/Requirements/Preview"));
const PreviewView = lazy(() => import("./components/Requirements/PreviewView"));
const LoginLogs = lazy(() => import("./components/Login/LoginLogs"));

const RouteTransition = ({ children }) => {
  return <>{children}</>;
};
// Auto-logout due to inactivity disabled (commented out)
// const refreshSession = () => {
//   const expirationTime = new Date().getTime() + 10 * 60 * 1000;
//   localStorage.setItem("tokenExpiration", expirationTime.toString());
// };

// const checkTokenExpiration = () => {
//   const expirationTime = localStorage.getItem("tokenExpiration");
//   if (!expirationTime) return true;
//   return new Date().getTime() > parseInt(expirationTime, 10);
// };

const AdminLayout = ({ children, loading }) => {
  const navigate = useNavigate();
  const location = useLocation();

  // Check auth status (only checks if empId exists; inactivity auto-logout commented out)
  const checkAuth = () => {
    const token = localStorage.getItem("empId");
    // const isExpired = checkTokenExpiration();

    if (!token && location.pathname !== "/login") {
      localStorage.removeItem("empId");
      localStorage.removeItem("role");
      localStorage.removeItem("tokenExpiration");

      navigate("/login", {
        state: {
          // sessionExpired: isExpired,
          from: location.pathname
        }
      });
    }
  };

  useEffect(() => {
    checkAuth();

    // Inactivity auto-logout listeners and timer commented out
    // refreshSession();
    // const handleActivity = () => refreshSession();
    // const events = ['mousedown', 'keypress', 'scroll', 'touchstart'];
    // events.forEach(event => {
    //   window.addEventListener(event, handleActivity);
    // });
    // const authInterval = setInterval(checkAuth, 60000);
    // return () => {
    //   events.forEach(event => {
    //     window.removeEventListener(event, handleActivity);
    //   });
    //   clearInterval(authInterval);
    // };
  }, [navigate, location.pathname]);

  // useEffect(() => {
  //   refreshSession();
  // }, [location.pathname]);

  return (
    <div className="app">
      <Topbar />
      <div className="main-content">
        <Suspense fallback={<Preloader />}>
          {children}
        </Suspense>
      </div>
    </div>
  );
};

function App() {
  return (
    <Router>
      <RoutesWithPreloader />
    </Router>
  );
}

const RoutesWithPreloader = () => {
  const location = useLocation();
  const role = localStorage.getItem("role");
  const loading = false;

  const employeeRoutes = [
    '/dashboard',
    '/schedules',
    '/attendance-table',
    '/attendance-form',
    '/leave-table',
    '/leave',
    '/leave-edit',
    '/task',
    '/task-form',
    '/task-edit',
    '/project',
    '/add-project',
    '/edit-project',
    '/mom',
    '/momdetails',
    '/mom-edit',
    '/search-results'
  ];

  const adminRoutes = [
    '/admin',
    '/dashboard',
    '/schedules',
    '/employee-table',
    '/employee-form',
    '/employee-edit',
    '/task',
    '/project',
    '/add-project',
    '/edit-project',
    '/client-table',
    '/client-edit',
    '/client-form',
    '/attendance-table',
    '/attendance-form',
    '/leave',
    '/leave-table',
    '/leave-edit',
    '/task-form',
    '/task-edit',
    '/lead-form',
    '/lead-table',
    '/lead-edit',
    '/daily-leads',
    '/converted-leads',
    '/adjustment-form',
    '/adjustment-table',
    '/adjustment-edit',
    '/payments-form',
    '/payments-table',
    '/payments-edit',
    '/expense-form',
    '/expense-table',
    '/expense-edit',
    '/mom',
    '/momdetails',
    '/mom-edit',
    '/payroll-table',
    '/payroll-form',
    '/quotation-form',
    '/quotation-table',
    '/quotation-edit',
    '/search-leads',
    '/search-results',
    '/requirements-table',
    '/login-logs',
  ];

  const isValidPath = (path) => {
    if (role === "employee") {
      return employeeRoutes.some(route => path.startsWith(route));
    } else {
      return adminRoutes.some(route => path.startsWith(route));
    }
  };

  return (
    <Suspense fallback={<Preloader />}>
      <Routes>
        <Route
          path="/"
          element={
            localStorage.getItem("empId") ? (
              <Navigate
                to={
                  String(role || "").toLowerCase() === "employee"
                    ? "/attendance-form"
                    : "/dashboard"
                }
                replace
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignUp />} />

        {/* ✅ PUBLIC STANDALONE PAGE */}
        <Route path="/requirements-form" element={<RequirementsForm />} />
        <Route path="/preview" element={<Preview />} />
        <Route path="/preview/:id" element={<PreviewView />} />

        <Route
          path="/*"
          element={
            role === "employee" ? (
              !isValidPath(location.pathname) ? (
                <Navigate to="/login" replace />
              ) : (
                <AdminLayout loading={loading}>
                  <Routes>
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/schedules" element={<Schedules />} />
                    <Route path="/attendance-table" element={<AttendanceTable />} />
                    <Route path="/attendance-form" element={<EmployeeAttendance />} />
                    <Route path="/leave-table" element={<LeaveTable />} />
                    <Route path="/leave" element={<Leave />} />
                    <Route path="/leave-edit/:id" element={<LeaveEdit />} />
                    <Route path="/task" element={<TaskList />} />
                    <Route path="/task-form" element={<TaskForm />} />
                    <Route path="/task-edit/:taskId" element={<TaskEdit />} />
                    <Route path="/task-detail/:id" element={<TaskDetail />} />
                    <Route path="/project" element={<ProjectManager />} />
                    <Route path="/add-project" element={<ProjectForm />} />
                    <Route path="/edit-project/:projectId" element={<ProjectEdit />} />
                    <Route path="/mom" element={<MoM />} />
                    <Route path="/momdetails" element={<BlogPage />} />
                    <Route path="/mom-edit/:id" element={<MoMEdit />} />
                    <Route path="/search-results" element={<SearchResults />} />
                    <Route path="*" element={<Navigate to="/login" replace />} />
                  </Routes>
                </AdminLayout>
              )
            ) : (
              !isValidPath(location.pathname) ? (
                <Navigate to="/login" replace />
              ) : (
                <AdminLayout loading={loading}>
                  <Routes>
                    <Route path="/admin" element={<AdminForm />} />
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/schedules" element={<Schedules />} />
                    <Route path="/employee-table" element={<EmployeeTable />} />
                    <Route path="/employee-form" element={<Employee />} />
                    <Route path="/employee-edit/:id" element={<EmployeeEdit />} />
                    <Route path="/task" element={<TaskList />} />
                    <Route path="/project" element={<ProjectManager />} />
                    <Route path="/add-project" element={<ProjectForm />} />
                    <Route path="/edit-project/:projectId" element={<ProjectEdit />} />
                    <Route path="/client-table" element={<ClientTable />} />
                    <Route path="/client-edit/:id" element={<ClientEdit />} />
                    <Route path="/client-form" element={<Client />} />
                    <Route path="/attendance-table" element={<AttendanceTable />} />
                    <Route path="/attendance-form" element={<EmployeeAttendance />} />
                    <Route path="/leave" element={<Leave />} />
                    <Route path="/leave-table" element={<LeaveTable />} />
                    <Route path="/leave-edit/:id" element={<LeaveEdit />} />
                    <Route path="/task-form" element={<TaskForm />} />
                    <Route path="/task-edit/:taskId" element={<TaskEdit />} />
                    <Route path="/task-detail/:id" element={<TaskDetail />} />
                    <Route path="/lead-form" element={<LeadForm />} />
                    <Route path="/lead-table" element={<LeadTable />} />
                    <Route path="/lead-edit/:id" element={<LeadEdit />} />
                    <Route path="/daily-leads" element={<DailyLeads key="daily" initialLeadView="daily" />} />
                    <Route
                      path="/converted-leads"
                      element={<DailyLeads key="converted" initialLeadView="converted" />}
                    />
                    <Route path="/search-leads" element={<SearchLeads />} />
                    <Route path="/adjustment-form" element={<Adjustment />} />
                    <Route path="/adjustment-table" element={<AdjustmentTable />} />
                    <Route path="/adjustment-edit/:id" element={<AdjustmentEdit />} />
                    <Route path="/payments-form" element={<Payments />} />
                    <Route path="/payments-table" element={<PaymentTable />} />
                    <Route path="/payments-edit/:id" element={<PaymentEdit />} />
                    <Route path="/expense-form" element={<Expenses />} />
                    <Route path="/expense-table" element={<ExpenseTable />} />
                    <Route path="/expense-edit/:id" element={<ExpensesEdit />} />
                    <Route path="/mom" element={<MoM />} />
                    <Route path="/momdetails" element={<BlogPage />} />
                    <Route path="/mom-edit/:id" element={<MoMEdit />} />
                    <Route path="/payroll-table" element={<PayrollEmployee />} />
                    <Route path="/payroll-form/:id" element={<PayrollForm />} />
                    <Route path="/quotation-form" element={<QuotationForm />} />
                    <Route path="/quotation-table" element={<QuotationTable />} />
                    <Route path="/quotation-edit/:id" element={<QuotationEdit />} />
                    <Route path="/search-results" element={<SearchResults />} />
                    <Route path="/requirements-table" element={<Requirements />} />
                    <Route path="/login-logs" element={<LoginLogs />} />
                    <Route path="*" element={<Navigate to="/login" replace />} />
                  </Routes>
                </AdminLayout>
              )
            )
          }
        />
      </Routes>
    </Suspense>
  );
};

export default App;