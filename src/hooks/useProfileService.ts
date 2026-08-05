import { useState, useEffect, useCallback } from "react";
import { profileService } from "@/services/profileService";
import { UseAuthContext } from "@/context/AuthContext";
import { VolunteerProfile } from "@/types/VolunteerProfile";
import { CompleteProfile } from "@/types/CompleteProfile";

/**
 * Custom hook for managing complete profile data (user profile + volunteer registration)
 * 
 * This hook combines both user profile and volunteer registration data into a single
 * fetch operation using Promise.all for optimal performance. It's ideal for pages
 * that need to display both sets of information simultaneously (e.g., profile pages).
 * 
 * @returns {Object} Complete profile state and convenient accessor properties
 * @property {CompleteProfile | null} completeProfile - Combined profile object with user and volunteer data
 * @property {UserProfile | null} userProfile - Extracted user profile data for easy access
 * @property {VolunteerProfile | null} volunteerProfile - Extracted volunteer profile data (null if not registered)
 * @property {boolean} isVolunteerRegistered - Convenient flag derived from volunteerProfile existence
 * @property {boolean} isLoading - Loading state for the combined fetch operation
 * @property {string | null} error - Error message if either fetch operation fails
 * @property {Function} refetch - Manually refetch both profile datasets
 * 
 * @example
 * ```tsx
 * const { 
 *   userProfile, 
 *   volunteerProfile, 
 *   isVolunteerRegistered,
 *   isLoading 
 * } = useCompleteProfile();
 * 
 * if (isLoading) return <LoadingSkeleton />;
 * 
 * return (
 *   <div>
 *     <h1>{userProfile?.full_name}</h1>
 *     {isVolunteerRegistered && (
 *       <VolunteerDetails data={volunteerProfile} />
 *     )}
 *   </div>
 * );
 * ```
 * 
 * @remarks
 * - Fetches both profiles in parallel for better performance
 * - Provides convenient direct access to userProfile and volunteerProfile
 * - Automatically handles cases where volunteer profile doesn't exist
 * - Preferred over using both useUserProfile and useVolunteerProfile separately
 * - Single loading state for both operations
 */
export const useCompleteProfile = () => {
  // State for storing combined profile data
  const [completeProfile, setCompleteProfile] =
    useState<CompleteProfile | null>(null);
  // Loading state for the combined fetch operation
  const [isLoading, setIsLoading] = useState(false);
  // Error state that captures failures from either fetch operation
  const [error, setError] = useState<string | null>(null);
  // Get current authentication session
  const { session } = UseAuthContext();

  /**
   * Fetches both user profile and volunteer profile in parallel
   * Uses Promise.all to fetch both datasets simultaneously for optimal performance
   * 
   * @remarks
   * - Fetches user profile (always present) and volunteer profile (may be null)
   * - Both fetches run in parallel, not sequentially
   * - If either fetch fails, error state is set
   * - Memoized to prevent unnecessary re-fetches
   */
  const fetchCompleteProfile = useCallback(async () => {
    // Guard clause: Ensure user is authenticated
    if (!session?.user?.id) {
      setError("User not authenticated");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Fetch both profiles in parallel using Promise.all
      const data = await profileService.getCompleteProfile(session.user.id);
      setCompleteProfile(data);
    } catch (err: any) {
      setError(err.message || "Failed to load complete profile");
      console.error("Error fetching complete profile:", err);
    } finally {
      setIsLoading(false);
    }
  }, [session?.user?.id]);

  /**
   * Effect: Auto-fetch complete profile when user becomes authenticated
   * Triggers on session.user.id or fetchCompleteProfile changes
   */
  useEffect(() => {
    if (session?.user?.id) {
      fetchCompleteProfile();
    }
  }, [session?.user?.id, fetchCompleteProfile]);

  return {
    // Complete profile object with both user and volunteer data
    completeProfile,
    // Convenient direct access to user profile (avoids nested access)
    userProfile: completeProfile?.userProfile || null,
    // Convenient direct access to volunteer profile (null if not registered)
    volunteerProfile: completeProfile?.volunteerProfile || null,
    // Boolean flag for easy conditional rendering
    isVolunteerRegistered: !!completeProfile?.volunteerProfile,
    isLoading,
    error,
    refetch: fetchCompleteProfile,
  };
};

/**
 * Custom hook for updating volunteer profile data
 * 
 * This hook provides a clean interface for updating volunteer profile fields in the volunteers table.
 * It handles loading states, error management, and provides feedback for form submissions.
 * Use this in profile editing forms or any component that needs to update volunteer information.
 * 
 * @returns {Object} Update function, loading and error states
 * @property {Function} updateVolunteerProfile - Function to update volunteer profile fields
 * @property {boolean} isUpdating - Loading state during update operation
 * @property {string | null} updateError - Error message if update fails
 * @property {boolean} updateSuccess - Success flag that can be used to show success feedback
 * @property {Function} resetUpdateState - Resets error and success states
 * 
 * @example
 * ```tsx
 * const { 
 *   updateVolunteerProfile, 
 *   isUpdating, 
 *   updateError,
 *   updateSuccess 
 * } = useUpdateVolunteerProfile();
 * 
 * const handleSave = async () => {
 *   try {
 *     await updateVolunteerProfile({
 *       full_name: "John Doe",
 *       contact_number: "9876543210",
 *       blood_group: "O+"
 *     });
 *     // Success - show success message
 *   } catch (error) {
 *     // Error already set in hook state
 *   }
 * };
 * ```
 * 
 * @remarks
 * - Automatically updates updated_at timestamp
 * - Throws errors for proper form validation integration
 * - Provides success state for showing success messages
 * - Does not automatically refetch - call refetch from useCompleteProfile if needed
 */
export const useUpdateVolunteerProfile = () => {
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const { session } = UseAuthContext();

  /**
   * Updates volunteer profile fields in the database
   * 
   * @param updates - Partial volunteer profile object with fields to update
   * @returns Promise<VolunteerProfile> - The updated volunteer profile data
   * @throws {Error} If user is not authenticated or update fails
   */
  const updateVolunteerProfile = async (
    updates: Partial<Omit<VolunteerProfile, "id" | "student_id" | "created_at" | "updated_at">>
  ) => {
    if (!session?.user?.id) {
      const error = new Error("User not authenticated");
      setUpdateError(error.message);
      throw error;
    }

    setIsUpdating(true);
    setUpdateError(null);
    setUpdateSuccess(false);

    try {
      const updatedProfile = await profileService.updateVolunteerProfile(
        session.user.id,
        updates
      );
      setUpdateSuccess(true);
      return updatedProfile;
    } catch (err: any) {
      const errorMessage = err.message || "Failed to update volunteer profile";
      setUpdateError(errorMessage);
      throw err;
    } finally {
      setIsUpdating(false);
    }
  };

  /**
   * Resets error and success states
   * Useful for clearing messages when user starts a new edit
   */
  const resetUpdateState = () => {
    setUpdateError(null);
    setUpdateSuccess(false);
  };

  return {
    updateVolunteerProfile,
    isUpdating,
    updateError,
    updateSuccess,
    resetUpdateState,
  };
};

