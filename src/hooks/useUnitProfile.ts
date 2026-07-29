import { useState, useEffect, useCallback } from "react";
import { unitProfileService, CollegeStudent, CollegeCourse, StandardCourse } from "@/services/unitProfileService";
import {
  UnitProfileWithCollege,
  UnitProfileUpdate,
  UnitStats,
} from "@/types/UnitProfile";

/**
 * Custom hook for managing unit profile state and operations
 * 
 * Provides a complete interface for unit profile management including:
 * - Profile data fetching with college information
 * - Profile updates with optimistic UI
 * - Statistics aggregation
 * - Password reset functionality
 * - Error handling and loading states
 * 
 * @param {string} unitId - The UUID of the unit from the profiles table
 * 
 * @returns {Object} Hook state and functions:
 *   - profile: Current unit profile with college details
 *   - stats: Unit statistics (volunteers, approvals, etc.)
 *   - isLoading: Loading state for initial data fetch
 *   - isUpdating: Loading state for profile updates
 *   - error: Error message if any operation fails
 *   - updateProfile: Function to update profile data
 *   - refreshProfile: Function to refetch profile data
 *   - refreshStats: Function to refetch statistics
 *   - resetPassword: Function to initiate password reset
 * 
 * @example
 * // Basic usage in a component
 * function UnitProfile() {
 *   const { profile, stats, isLoading, updateProfile } = useUnitProfile(unitId);
 *   
 *   if (isLoading) return <Loading />;
 *   
 *   return (
 *     <div>
 *       <h1>{profile.unit_number}</h1>
 *       <p>{profile.college_name}</p>
 *       <p>Total Volunteers: {stats.totalVolunteers}</p>
 *     </div>
 *   );
 * }
 * 
 * @example
 * // With profile editing
 * const { profile, updateProfile, isUpdating } = useUnitProfile(unitId);
 * 
 * const handleSave = async (updates) => {
 *   try {
 *     await updateProfile(updates);
 *     alert('Profile updated successfully');
 *   } catch (error) {
 *     alert('Update failed: ' + error.message);
 *   }
 * };
 * 
 * @example
 * // With password reset
 * const { profile, resetPassword } = useUnitProfile(unitId);
 * 
 * const handleReset = async () => {
 *   if (confirm('Send password reset email?')) {
 *     await resetPassword();
 *     alert('Reset email sent to ' + profile.po_email);
 *   }
 * };
 */
export function useUnitProfile(unitId: string) {
  const [profile, setProfile] = useState<UnitProfileWithCollege | null>(null);
  const [stats, setStats] = useState<UnitStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [courses, setCourses] = useState<CollegeCourse[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);
  const [standardCourses, setStandardCourses] = useState<StandardCourse[]>([]);
  const [isLoadingStandardCourses, setIsLoadingStandardCourses] = useState(false);
  const [collegeStudents, setCollegeStudents] = useState<CollegeStudent[]>([]);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [studentsError, setStudentsError] = useState<string | null>(null);

  /**
   * Fetch unit profile data
   * Optimized to fetch profile and stats in parallel
   */
  const fetchProfile = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Fetch profile and stats in parallel for better performance
      const [profileData, statsData] = await Promise.all([
        unitProfileService.getUnitProfile(unitId),
        unitProfileService.getUnitStats(unitId),
      ]);

      setProfile(profileData);
      setStats(statsData);
    } catch (err: any) {
      console.error("Error fetching unit profile:", err);
      setError(err.message || "Failed to load unit profile");
    } finally {
      setIsLoading(false);
    }
  }, [unitId]);

  /**
   * Fetch only statistics (for periodic updates without refreshing profile)
   */
  const fetchStats = useCallback(async () => {
    try {
      const statsData = await unitProfileService.getUnitStats(unitId);
      setStats(statsData);
    } catch (err: any) {
      console.error("Error fetching unit stats:", err);
      // Don't set global error for stats-only failures
    }
  }, [unitId]);

  /**
   * Update unit profile with optimistic UI update
   */
  const updateProfile = useCallback(
    async (updates: UnitProfileUpdate) => {
      if (!profile) {
        throw new Error("Profile not loaded");
      }

      try {
        setIsUpdating(true);
        setError(null);

        // Optimistic update - immediately update UI
        const optimisticProfile = { ...profile, ...updates };
        setProfile(optimisticProfile);

        // Perform actual update
        const updatedProfile = await unitProfileService.updateUnitProfile(
          profile.unit_number,
          updates
        );

        // Update with server response (includes college info)
        setProfile({ ...profile, ...updatedProfile });
      } catch (err: any) {
        console.error("Error updating unit profile:", err);
        setError(err.message || "Failed to update profile");
        
        // Revert optimistic update on error by refetching
        await fetchProfile();
        
        throw err; // Re-throw so caller can handle
      } finally {
        setIsUpdating(false);
      }
    },
    [profile, fetchProfile]
  );

  /**
   * Initiate password reset
   */
  const resetPassword = useCallback(async () => {
    try {
      setError(null);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) throw new Error("Could not fetch user email");
      await unitProfileService.requestPasswordReset(user.email);
    } catch (err: any) {
      console.error("Error requesting password reset:", err);
      setError(err.message || "Failed to send password reset email");
      throw err;
    }
  }, []);

  /**
   * Update the authentication email
   */
  const updateAuthEmail = useCallback(async (newEmail: string) => {
    try {
      setError(null);
      const { error } = await supabase.auth.updateUser({ email: newEmail });
      if (error) throw error;
    } catch (err: any) {
      console.error("Error updating auth email:", err);
      setError(err.message || "Failed to update authentication email");
      throw err;
    }
  }, []);

  /**
   * Refresh profile data (manual refresh)
   */
  const refreshProfile = useCallback(async () => {
    await fetchProfile();
  }, [fetchProfile]);

  /**
   * Refresh only stats (useful for periodic updates)
   */
  const refreshStats = useCallback(async () => {
    await fetchStats();
  }, [fetchStats]);

  /**
   * Fetch college courses
   */
  const fetchCourses = useCallback(async () => {
    if (!profile?.college_id) return;

    try {
      setIsLoadingCourses(true);
      const coursesData = await unitProfileService.getCollegeCourses(profile.college_id);
      setCourses(coursesData);
    } catch (err: any) {
      console.error("Error fetching courses:", err);
    } finally {
      setIsLoadingCourses(false);
    }
  }, [profile?.college_id]);

  /**
   * Fetch the standard course catalog (global, not college-specific)
   */
  const fetchStandardCourses = useCallback(async () => {
    try {
      setIsLoadingStandardCourses(true);
      const data = await unitProfileService.getStandardCourses();
      setStandardCourses(data);
    } catch (err: any) {
      console.error("Error fetching standard courses:", err);
    } finally {
      setIsLoadingStandardCourses(false);
    }
  }, []);

  /**
   * Add a course to this college by selecting from the standard catalog
   */
  const addCourse = useCallback(async (standardCourse: StandardCourse) => {
    if (!profile?.college_id) {
      throw new Error("College ID not found");
    }

    try {
      setIsLoadingCourses(true);
      setError(null);
      await unitProfileService.addCourse(profile.college_id, {
        name: standardCourse.name,
        code: standardCourse.code,
        standardCourseId: standardCourse.id,
      });
      await fetchCourses(); // Refresh courses list
    } catch (err: any) {
      console.error("Error adding course:", err);
      setError(err.message || "Failed to add course");
      throw err;
    } finally {
      setIsLoadingCourses(false);
    }
  }, [profile?.college_id, fetchCourses]);

  /**
   * Delete a course
   */
  const deleteCourse = useCallback(async (courseId: string) => {
    try {
      setIsLoadingCourses(true);
      setError(null);
      await unitProfileService.deleteCourse(courseId);
      await fetchCourses(); // Refresh courses list
    } catch (err: any) {
      console.error("Error deleting course:", err);
      setError(err.message || "Failed to delete course");
      throw err;
    } finally {
      setIsLoadingCourses(false);
    }
  }, [fetchCourses]);

  // Initial data fetch
  useEffect(() => {
    if (unitId) {
      fetchProfile();
    }
  }, [unitId, fetchProfile]);

  // Fetch courses when profile is loaded
  useEffect(() => {
    if (profile?.college_id) {
      fetchCourses();
    }
  }, [profile?.college_id, fetchCourses]);

  // Fetch the standard course catalog once
  useEffect(() => {
    fetchStandardCourses();
  }, [fetchStandardCourses]);

  /**
   * Fetch student profiles from the same college as this unit
   */
  const fetchCollegeStudents = useCallback(async (search?: string) => {
    if (!profile?.college_id) return;
    try {
      setIsLoadingStudents(true);
      setStudentsError(null);
      const data = await unitProfileService.getCollegeStudents(profile.college_id, search);
      setCollegeStudents(data);
    } catch (err: any) {
      setStudentsError(err.message || 'Failed to fetch students');
    } finally {
      setIsLoadingStudents(false);
    }
  }, [profile?.college_id]);

  // Load students when college is known
  useEffect(() => {
    if (profile?.college_id) {
      fetchCollegeStudents();
    }
  }, [profile?.college_id, fetchCollegeStudents]);

  return {
    profile,
    stats,
    isLoading,
    isUpdating,
    error,
    updateProfile,
    refreshProfile,
    refreshStats,
    resetPassword,
    updateAuthEmail,
    courses,
    isLoadingCourses,
    fetchCourses,
    standardCourses,
    isLoadingStandardCourses,
    addCourse,
    deleteCourse,
    collegeStudents,
    isLoadingStudents,
    studentsError,
    fetchCollegeStudents,
  };
}
