import { useState, useEffect, useCallback } from 'react';
import DashboardNavigation from '../../../components/common/DashboardNavigation';
import { Footer } from '@/components/ui/Footer';
import { useUnitProfile } from '@/hooks/useUnitProfile';
import { UseAuthContext } from '@/context/AuthContext';
import { CollegeStudent } from '@/services/unitProfileService';
import {
    Search,
    Users,
    UserCheck,
    RefreshCw,
    AlertCircle,
    GraduationCap,
    Phone,
    Mail,
    BookOpen,
    ChevronDown,
    ChevronUp,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/shadcn/card';
import { Badge } from '@/components/shadcn/badge';
import { Skeleton } from '@/components/shadcn/skeleton';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

// ──────────────────────────────────────────────────────────────────────────────
// Sub-components
// ──────────────────────────────────────────────────────────────────────────────

function StudentCardSkeleton() {
    return (
        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
            <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-full" />
                <div className="flex-1 space-y-1">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-3 w-full" />
        </div>
    );
}

function StudentCard({ student }: { student: CollegeStudent }) {
    const [expanded, setExpanded] = useState(false);
    const initials = student.full_name
        ? student.full_name.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase()
        : '?';

    const isEnrolled = !!student.unit_id;

    return (
        <div className="bg-white rounded-xl border border-gray-200 hover:border-nss-300 hover:shadow-md transition-all duration-200">
            {/* Main row */}
            <div
                className="flex items-center gap-3 p-4 cursor-pointer select-none"
                onClick={() => setExpanded(v => !v)}
                role="button"
                tabIndex={0}
                onKeyDown={e => e.key === 'Enter' && setExpanded(v => !v)}
            >
                {/* Avatar */}
                <div className="size-10 rounded-full bg-nss-100 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-nss-700">{initials}</span>
                </div>

                {/* Name + KTU ID */}
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">
                        {student.full_name || 'Unnamed Student'}
                    </p>
                    <p className="text-xs text-gray-500 font-mono truncate">
                        {student.ktu_id || 'No KTU ID'}
                    </p>
                </div>

                {/* Status badge */}
                <div className="flex items-center gap-2 flex-shrink-0">
                    {isEnrolled ? (
                        <Badge variant="success" className="text-xs gap-1">
                            <UserCheck className="size-3" />
                            Enrolled
                        </Badge>
                    ) : (
                        <Badge variant="secondary" className="text-xs">
                            Registered
                        </Badge>
                    )}
                    {expanded
                        ? <ChevronUp className="size-4 text-gray-400" />
                        : <ChevronDown className="size-4 text-gray-400" />
                    }
                </div>
            </div>

            {/* Expanded details */}
            {expanded && (
                <div className="border-t border-gray-100 px-4 pb-4 pt-3 space-y-2">
                    {student.email && (
                        <div className="flex items-center gap-2 text-xs text-gray-600">
                            <Mail className="size-3.5 text-gray-400 flex-shrink-0" />
                            <span className="truncate">{student.email}</span>
                        </div>
                    )}
                    {student.mobile && (
                        <div className="flex items-center gap-2 text-xs text-gray-600">
                            <Phone className="size-3.5 text-gray-400 flex-shrink-0" />
                            <span>{student.mobile}</span>
                        </div>
                    )}
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                        <GraduationCap className="size-3.5 flex-shrink-0" />
                        <span>Joined {dayjs(student.created_at).fromNow()}</span>
                    </div>
                </div>
            )}
        </div>
    );
}

// ──────────────────────────────────────────────────────────────────────────────
// Main page
// ──────────────────────────────────────────────────────────────────────────────

export default function UnitStudents() {
    const { session } = UseAuthContext();
    const unitId = session?.user?.id;

    const {
        profile,
        isLoading: isProfileLoading,
        collegeStudents,
        isLoadingStudents,
        studentsError,
        fetchCollegeStudents,
    } = useUnitProfile(unitId || '');

    const [searchQuery, setSearchQuery] = useState('');

    // Debounced search
    const debouncedFetch = useCallback(() => {
        const t = setTimeout(() => {
            fetchCollegeStudents(searchQuery || undefined);
        }, 300);
        return () => clearTimeout(t);
    }, [searchQuery, fetchCollegeStudents]);

    useEffect(() => {
        const cleanup = debouncedFetch();
        return cleanup;
    }, [debouncedFetch]);

    const enrolledCount = collegeStudents.filter(s => s.unit_id).length;
    const registeredCount = collegeStudents.length;

    return (
        <div className="min-h-dvh bg-gray-50 font-isans flex flex-col">
            <DashboardNavigation mode="unit" />

            <div className="space-y-6 px-4 sm:px-6 pb-6 flex-grow">

                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">College Students</h1>
                        <p className="text-sm text-gray-500 mt-1">
                            Students from{' '}
                            <span className="font-medium text-nss-700">
                                {isProfileLoading ? '…' : (profile?.college_name || 'your college')}
                            </span>{' '}
                            who have registered on the platform
                        </p>
                    </div>

                    <button
                        onClick={() => fetchCollegeStudents(searchQuery || undefined)}
                        disabled={isLoadingStudents}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors self-start sm:self-auto"
                    >
                        <RefreshCw className={`size-4 ${isLoadingStudents ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                </div>

                {/* Summary cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    <Card className="hover:shadow-md transition-shadow">
                        <CardContent className="p-4 sm:p-6">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="size-9 rounded-lg bg-nss-100 flex items-center justify-center">
                                    <Users className="size-5 text-nss-600" />
                                </div>
                                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Registered</p>
                            </div>
                            {isLoadingStudents
                                ? <Skeleton className="h-8 w-12" />
                                : <p className="text-3xl font-bold text-gray-900 tabular-nums">{registeredCount}</p>
                            }
                            <p className="text-xs text-gray-400 mt-1">Total accounts created</p>
                        </CardContent>
                    </Card>

                    <Card className="hover:shadow-md transition-shadow">
                        <CardContent className="p-4 sm:p-6">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="size-9 rounded-lg bg-green-100 flex items-center justify-center">
                                    <UserCheck className="size-5 text-green-600" />
                                </div>
                                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Enrolled</p>
                            </div>
                            {isLoadingStudents
                                ? <Skeleton className="h-8 w-12" />
                                : <p className="text-3xl font-bold text-gray-900 tabular-nums">{enrolledCount}</p>
                            }
                            <p className="text-xs text-gray-400 mt-1">Linked to a unit</p>
                        </CardContent>
                    </Card>

                    <Card className="hover:shadow-md transition-shadow col-span-2 sm:col-span-1">
                        <CardContent className="p-4 sm:p-6">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="size-9 rounded-lg bg-yellow-100 flex items-center justify-center">
                                    <BookOpen className="size-5 text-yellow-600" />
                                </div>
                                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Not Enrolled</p>
                            </div>
                            {isLoadingStudents
                                ? <Skeleton className="h-8 w-12" />
                                : <p className="text-3xl font-bold text-gray-900 tabular-nums">
                                    {registeredCount - enrolledCount}
                                </p>
                            }
                            <p className="text-xs text-gray-400 mt-1">Yet to join a unit</p>
                        </CardContent>
                    </Card>
                </div>

                {/* Student list */}
                <Card>
                    <CardHeader className="pb-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <GraduationCap className="size-5 text-nss-600" />
                                    Student Directory
                                </CardTitle>
                                <CardDescription className="mt-1">
                                    All students from your college who have created an account
                                </CardDescription>
                            </div>
                            <Badge variant="secondary" className="self-start sm:self-auto text-sm px-3 py-1">
                                {registeredCount} student{registeredCount !== 1 ? 's' : ''}
                            </Badge>
                        </div>

                        {/* Search */}
                        <div className="relative mt-3">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search by name, KTU ID, or email…"
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-nss-500 focus:border-transparent transition-shadow"
                            />
                        </div>
                    </CardHeader>

                    <CardContent>
                        {/* Error state */}
                        {studentsError && (
                            <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg mb-4 text-sm text-red-700">
                                <AlertCircle className="size-4 flex-shrink-0" />
                                {studentsError}
                            </div>
                        )}

                        {/* Loading skeletons */}
                        {isLoadingStudents && (
                            <div className="space-y-3">
                                {Array.from({ length: 6 }).map((_, i) => (
                                    <StudentCardSkeleton key={i} />
                                ))}
                            </div>
                        )}

                        {/* Empty state */}
                        {!isLoadingStudents && !studentsError && collegeStudents.length === 0 && (
                            <div className="text-center py-16">
                                <div className="mx-auto size-14 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                                    <Users className="size-7 text-gray-400" />
                                </div>
                                <p className="text-gray-700 font-semibold mb-1">
                                    {searchQuery ? 'No students match your search' : 'No students registered yet'}
                                </p>
                                <p className="text-gray-500 text-sm">
                                    {searchQuery
                                        ? 'Try a different name, KTU ID or email'
                                        : 'Students from your college will appear here once they create an account'
                                    }
                                </p>
                            </div>
                        )}

                        {/* Student cards grid */}
                        {!isLoadingStudents && collegeStudents.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                                {collegeStudents.map(student => (
                                    <StudentCard key={student.id} student={student} />
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Footer />
        </div>
    );
}
