import VolunteerRegistrationPage from '@/views/dashboard/student/VolunteerRegistrationPage';
import { lazy, ComponentType } from 'react';
import { Navigate } from 'react-router-dom';
// Lazy-loaded route components
const HomePage = lazy(() => import('@/views/miscellaneous/home/HomeView'));
const AboutView = lazy(() => import('@/views/miscellaneous/about/AboutView'));
const BloodDonationView = lazy(() => import('@/views/miscellaneous/blood-donation/BloodDonationView'));
const TreeTagView = lazy(() => import('@/views/miscellaneous/tree-tag/TreeTagView'));
const BlogView = lazy(() => import('@/views/miscellaneous/blog/BlogView'));
const WebsiteTeamView = lazy(() => import('@/views/miscellaneous/website-team/WebsiteTeamView'));
const ContactView = lazy(() => import('@/views/contact/ContactView'));
const LoginView = lazy(() => import('@/views/auth/login/LoginView'));
const RegisterView = lazy(() => import('@/views/auth/register/RegisterView'));
const StudentDashboard = lazy(() => import('@/views/dashboard/student/StudentDashboard'));
const StudentProfile = lazy(() => import('@/views/dashboard/student/StudentProfile'));
const ActivitySubmissionPage = lazy(() => import('@/views/dashboard/student/ActivitySubmissionPage'));
const UnitDashboard = lazy(() => import('@/views/dashboard/unit/UnitDashboard'));
const UnitProfile = lazy(() => import('@/views/dashboard/unit/UnitProfile'));
const UnitVolunteers = lazy(() => import('@/views/dashboard/unit/UnitVolunteers'));
const UnitSubmissions = lazy(() => import('@/views/dashboard/unit/UnitSubmissions'));
const UnitActivity = lazy(() => import('@/views/dashboard/unit/UnitActivity'));
const UnitStudents = lazy(() => import('@/views/dashboard/unit/UnitStudents'));
const NotFoundView = lazy(() => import('../views/miscellaneous/not-found/NotFoundView'));
const UnauthorizedView = lazy(() => import('../views/miscellaneous/unauthorized/UnauthorizedView'));
const AdminLoginView = lazy(() => import('@/views/auth/admin/AdminLogin'));
const AdminDashboard = lazy(() => import('@/views/dashboard/admin/AdminDashboard'));
const AdminProfile = lazy(() => import('@/views/dashboard/admin/AdminProfile'));
const AdminVolunteers = lazy(() => import('@/views/dashboard/admin/AdminVolunteers'));
const AdminUsers = lazy(() => import('@/views/dashboard/admin/AdminUsers'));
const AdminReports = lazy(() => import('@/views/dashboard/admin/AdminReports'));
const AdminSubmissions = lazy(() => import('@/views/dashboard/admin/AdminSubmissions'));
const AdminActivities = lazy(() => import('@/views/dashboard/admin/AdminActivities'));
const CreateActivity = lazy(() => import('@/views/dashboard/unit/CreateActivity'));
const ResetPasswordView = lazy(() => import('@/views/auth/reset-password/ResetPasswordView'));
const ForgotPasswordView = lazy(() => import('@/views/auth/forgot-password/ForgotPasswordView'));
const FlagshipAdminDashboard = lazy(() => import('@/views/dashboard/flagship-admin/FlagshipAdminDashboard'));
const FlagshipAdminSubmissions = lazy(() => import('@/views/dashboard/flagship-admin/FlagshipAdminSubmissions'));
const FlagshipAdminManageRCO = lazy(() => import('@/views/dashboard/flagship-admin/FlagshipAdminManageRCO'));
const RCODashboard = lazy(() => import('@/views/dashboard/rco/RCODashboard'));
const RCOSubmissions = lazy(() => import('@/views/dashboard/rco/RCOSubmissions'));

export interface AppRoute {
    path: string;
    label?: string;        // For navbar
    nav?: boolean;

    protected?: boolean;   // Requires auth
    roles?: Array<'student' | 'unit' | 'admin' | 'flagship_admin' | 'rco'>; // Allowed roles
    component: ComponentType<any>;
}

// NOTE: Order matters: root redirect should precede wildcard in final rendering.
export const appRoutes: AppRoute[] = [
    // Redirect legacy '/' to new '/home' path
    { path: '/', component: () => <Navigate to="/home" replace /> },
    { path: '/home', label: 'Home', nav: true, component: HomePage },
    { path: '/about', label: 'About Us', nav: true, component: AboutView },
    { path: '/blood-donation', label: 'Rudhirasena', nav: true, component: BloodDonationView },
    { path: '/tree-tag', label: 'NRPF', nav: true, component: TreeTagView },
    { path: '/blog', label: 'Blog', component: BlogView },
    { path: '/website-team', label: 'Website Team', component: WebsiteTeamView },
    { path: '/contact', label: 'Contact Us', component: ContactView },
    { path: '/unauthorized', component: UnauthorizedView },
    { path: '/login', component: LoginView },
    { path: '/register', component: RegisterView },
    { path: '/dashboard/student', component: StudentDashboard, protected: true, roles: ['student'] },
    { path: '/dashboard/student/profile', component: StudentProfile, protected: true, roles: ['student'] },
    { path: '/dashboard/student/submit', component: ActivitySubmissionPage, protected: true, roles: ['student'] },
    { path: '/dashboard/student/volunteer-registration', component: VolunteerRegistrationPage, protected: true, roles: ['student'] },
    { path: '/dashboard/unit', component: UnitDashboard, protected: true, roles: ['unit'] },
    { path: '/dashboard/unit/profile', component: UnitProfile, protected: true, roles: ['unit'] },
    { path: '/dashboard/unit/volunteer', component: UnitVolunteers, protected: true, roles: ['unit'] },
    { path: '/dashboard/unit/students', component: UnitStudents, protected: true, roles: ['unit'] },
    { path: '/dashboard/unit/submissions', component: UnitSubmissions, protected: true, roles: ['unit'] },
    { path: '/dashboard/unit/activities', component: UnitActivity, protected: true, roles: ['unit'] },
    { path: '/dashboard/unit/activities/create', component: CreateActivity, protected: true, roles: ['unit'] },
    // Legacy redirect
    { path: '/dashboard/unit/activity', component: () => <Navigate to="/dashboard/unit/activities" replace /> },
    // Legacy redirect
    { path: '/dashboard/faculty', component: () => <Navigate to="/dashboard/unit" replace /> },
    { path: '/adminlogin', label: 'Admin Login', nav: false, component: AdminLoginView },
    { path: '/dashboard/admin', component: AdminDashboard, protected: true, roles: ['admin'] },
    { path: '/dashboard/admin/profile', component: AdminProfile, protected: true, roles: ['admin'] },
    { path: '/dashboard/admin/volunteers', component: AdminVolunteers, protected: true, roles: ['admin'] },
    { path: '/dashboard/admin/users', component: AdminUsers, protected: true, roles: ['admin'] },
    { path: '/dashboard/admin/reports', component: AdminReports, protected: true, roles: ['admin'] },
    { path: '/dashboard/admin/submissions', component: AdminSubmissions, protected: true, roles: ['admin'] },
    { path: '/dashboard/admin/activities', component: AdminActivities, protected: true, roles: ['admin'] },
    { path: '/auth/reset-password', component: ResetPasswordView },
    { path: '/forgot-password', component: ForgotPasswordView },
    // Flagship Admin routes
    { path: '/dashboard/flagship-admin', component: FlagshipAdminDashboard, protected: true, roles: ['flagship_admin'] },
    { path: '/dashboard/flagship-admin/submissions', component: FlagshipAdminSubmissions, protected: true, roles: ['flagship_admin'] },
    { path: '/dashboard/flagship-admin/manage-rco', component: FlagshipAdminManageRCO, protected: true, roles: ['flagship_admin'] },
    // RCO routes
    { path: '/dashboard/rco', component: RCODashboard, protected: true, roles: ['rco'] },
    { path: '/dashboard/rco/submissions', component: RCOSubmissions, protected: true, roles: ['rco'] },
];

export const notFoundRoute: AppRoute = { path: '*', component: NotFoundView };



