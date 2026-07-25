import { Dropdown, FilledButton, TextField, Footer } from "@/components/ui";
import { DashboardHeader } from "./sections";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";

import { generalService } from "@/services/generalService";
import {
    getAllDistricts,
    getTaluksByDistrict,
    getVillagesByTaluk,
} from "@/utils/data/taluks";
import {
    languages,
    VolunteerFormFields,
    VolunteerSchema,
} from "@/types/VolunteerFormSchema";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePreviewFileUpload } from "@/components/common";
import { bloodGroups, communities, genders, religions } from "@/utils/data/community";
import { useVolunteerRegistration } from "@/hooks/useVolunteerRegistration";
import { UseAuthContext } from "@/context/AuthContext";
import { useState, useEffect } from "react";
import ErrorPop from "@/components/common/ErrorPop";
import SuccessModal from "@/components/common/SuccessModal";

const VolunteerRegistrationPage = () => {
    const currentYear: string = new Date().getFullYear().toString();
    const [showSuccessModal, setShowSuccessModal] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
        setValue,
        watch,
        reset,
    } = useForm<VolunteerFormFields>({
        resolver: zodResolver(VolunteerSchema),
    });



    const { registerVolunteer, isLoading, error, resetState, getCollegeCourses } =
        useVolunteerRegistration();
    const { session } = UseAuthContext();

    const [collegeCourses, setCollegeCourses] = useState<any[]>([]);
    const [collegeUnits, setCollegeUnits] = useState<{ id: string; unitNumber: string }[]>([]);
    const [isLoadingCollegeInfo, setIsLoadingCollegeInfo] = useState(true);
    const [collegeDistrict, setCollegeDistrict] = useState("");

    // Fetch college info (district, name) and units from the student's profile
    useEffect(() => {
        const fetchCollegeInfo = async () => {
            if (!session?.user?.id) return;
            setIsLoadingCollegeInfo(true);
            try {
                const [info, courses] = await Promise.all([
                    generalService.getStudentCollegeInfo(session.user.id),
                    getCollegeCourses(),
                ]);
                setCollegeCourses(courses);
                if (info) {
                    setCollegeDistrict(info.district);
                    const units = await generalService.getUnitsByCollege(info.collegeId);
                    setCollegeUnits(units);
                }
            } catch (err) {
                console.error("Error fetching college info:", err);
            } finally {
                setIsLoadingCollegeInfo(false);
            }
        };
        fetchCollegeInfo();
    }, [session?.user?.id]);

    // Watch district and taluk values from React Hook Form state
    const watchDistrict = watch("district");
    const watchTaluk = watch("taluk");
    const watchPhoto = watch("photo");
    const watchSignature = watch("signature");

    const [loadingStep, setLoadingStep] = useState<string>('');

    const onSubmit = async (data: VolunteerFormFields) => {
        try {
            setLoadingStep("Verifying details...");
            // Simulate a brief delay to show the first step
            await new Promise(res => setTimeout(res, 600));
            setLoadingStep("Uploading documents...");
            await new Promise(res => setTimeout(res, 600));
            setLoadingStep("Finalizing registration...");
            await registerVolunteer(data);
            setShowSuccessModal(true);
            setLoadingStep("");
            // Reset form after 3 seconds
            setTimeout(() => {
                reset();
                setShowSuccessModal(false);
            }, 3000);
        } catch (err) {
            setLoadingStep("");
            // Error handling is done in the hook
        }
    }; //function end

    return (
        <div className="min-h-screen bg-nss-50">
            <DashboardHeader />

            {/* Loading Overlay */}
            {(isSubmitting || isLoading) && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 transition-opacity">
                    <div className="bg-white rounded-xl p-8 flex flex-col items-center shadow-2xl max-w-sm w-full mx-4">
                        <Loader2 className="w-10 h-10 text-nss-600 animate-spin mb-4" />
                        <p className="text-lg font-semibold text-nss-900">{loadingStep || "Submitting..."}</p>
                    </div>
                </div>
            )}

            {/* Success Modal */}
            {showSuccessModal && (
                <SuccessModal
                    title="Registration Successful"
                    message="Your volunteer registration has been submitted successfully."
                />
            )}

            {/* Error Alert */}
            {error && <ErrorPop error={error} onCloseClick={resetState} />}

            {/* Main Content */}
            <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-12 sm:py-16">
                <div className="mb-10 sm:mb-14">
                    <h2 className="text-3xl sm:text-5xl font-isans font-bold text-nss-900 tracking-tight">
                        Volunteer Registration
                    </h2>
                    <p className="mt-3 text-base sm:text-lg text-nss-600">
                        Please complete your details to join the National Service Scheme.
                    </p>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-12 sm:space-y-16">
                    {/* Institution Details Section */}
                    <div className="relative">
                        <div className="flex items-center justify-between mb-6 pb-4 border-b border-nss-200">
                            <h3 className="text-xl font-isans font-semibold text-nss-800 tracking-tight">
                                1. Institution Details
                            </h3>
                            {!errors.unit && !errors.semester && !errors.course && !errors.admissionYear && !errors.ktuId && watch('unit') && watch('course') && watch('ktuId') && (
                                <CheckCircle2 className="w-5 h-5 text-tree-600 animate-fadeIn" />
                            )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                            <TextField
                                label="College District"
                                required
                                value={isLoadingCollegeInfo ? "Loading..." : collegeDistrict || "N/A"}
                                disabled
                            />
                            <Dropdown
                                {...register("unit")}
                                label="Select College Unit"
                                required
                                placeholder={isLoadingCollegeInfo ? "Loading units..." : collegeUnits.length > 0 ? "Select your unit" : "No units found for your college"}
                                options={collegeUnits.map((u) => ({
                                    value: u.unitNumber,
                                    label: u.unitNumber,
                                }))}
                                error={errors.unit}
                                disabled={isLoadingCollegeInfo || collegeUnits.length === 0}
                            />
                            <Dropdown
                                {...register("semester")}
                                required
                                label="Enrollment Semester"
                                placeholder="Select your semester"
                                error={errors.semester}
                                options={["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8"]}
                            />
                            <Dropdown
                                {...register("course")}
                                required
                                label="Course"
                                placeholder="Select your course"
                                options={collegeCourses}
                                error={errors.course}
                            />
                            <TextField
                                {...register("admissionYear", { valueAsNumber: true })}
                                required
                                type="number"
                                label="Admission Year"
                                placeholder={`e.g. ${currentYear}`}
                                error={errors.admissionYear as any}
                            />
                            <TextField
                                {...register("ktuId")}
                                required
                                label="KTU ID"
                                placeholder="Enter your KTU ID"
                                error={errors.ktuId}
                            />
                        </div>
                    </div>

                    {/* Personal Details Section */}
                    <div className="relative">
                        <div className="flex items-center justify-between mb-6 pb-4 border-b border-nss-200">
                            <h3 className="text-xl font-isans font-semibold text-nss-800 tracking-tight">
                                2. Personal Details
                            </h3>
                            {!errors.name && !errors.gender && !errors.dob && !errors.contactNumber && !errors.whatsappNumber && !errors.religion && !errors.community && !errors.bloodGroup && !errors.height && !errors.weight && watch('name') && watch('contactNumber') && (
                                <CheckCircle2 className="w-5 h-5 text-tree-600 animate-fadeIn" />
                            )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                            <TextField
                                {...register("name")}
                                required
                                label="Full Name"
                                placeholder="Enter your full name"
                                error={errors.name}
                            />
                            <Dropdown
                                {...register("gender")}
                                required
                                error={errors.gender}
                                label="Gender"
                                placeholder="Select your gender"
                                options={genders}
                            />
                            <TextField
                                {...register("dob")}
                                required
                                type="date"
                                error={errors.dob}
                                label="Date of Birth"
                                placeholder="Select your date of birth"
                            />
                            <TextField
                                {...register("contactNumber")}
                                required
                                type="tel"
                                label="Contact Number"
                                placeholder="Enter your contact number"
                                error={errors.contactNumber}
                            />
                            <TextField
                                {...register("whatsappNumber")}
                                required
                                type="tel"
                                label="WhatsApp Number"
                                placeholder="Enter your WhatsApp number"
                                error={errors.whatsappNumber}
                            />
                            <Dropdown
                                {...register("religion")}
                                required
                                error={errors.religion}
                                label="Religion"
                                placeholder="Select your religion"
                                options={religions}
                            />
                            <Dropdown
                                {...register("community")}
                                error={errors.community}
                                required
                                label="Community"
                                placeholder="Select your community"
                                options={communities}
                            />
                            <Dropdown
                                {...register("bloodGroup")}
                                error={errors.bloodGroup}
                                required
                                label="Blood Group"
                                placeholder="Select your blood group"
                                options={bloodGroups}
                            />
                            <TextField
                                {...register("height")}
                                required
                                type="number"
                                label="Height (cm)"
                                placeholder="Enter your height"
                                error={errors.height}
                            />
                            <TextField
                                {...register("weight")}
                                required
                                type="number"
                                label="Weight (kg)"
                                placeholder="Enter your weight"
                                error={errors.weight}
                            />
                        </div>
                    </div>

                    {/* Address Details Section */}
                    <div className="relative">
                        <div className="flex items-center justify-between mb-6 pb-4 border-b border-nss-200">
                            <h3 className="text-xl font-isans font-semibold text-nss-800 tracking-tight">
                                3. Address Details
                            </h3>
                            {!errors.district && !errors.taluk && !errors.village && !errors.pincode && !errors.permanentAddress && watch('district') && watch('taluk') && watch('village') && watch('pincode') && watch('permanentAddress') && (
                                <CheckCircle2 className="w-5 h-5 text-tree-600 animate-fadeIn" />
                            )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                            {/* District - Reset dependent fields on change */}
                            <Dropdown
                                {...register("district")}
                                onChange={(e) => {
                                    setValue("district", e.target.value, { shouldValidate: true, shouldDirty: true });
                                    setValue("taluk", "");
                                    setValue("village", "");
                                }}
                                required
                                error={errors.district}
                                label="District"
                                placeholder="Select your district"
                                options={getAllDistricts()}
                            />

                            {/* Taluk - Options depend on watchDistrict */}
                            <Dropdown
                                {...register("taluk")}
                                onChange={(e) => {
                                    setValue("taluk", e.target.value, { shouldValidate: true, shouldDirty: true });
                                    setValue("village", "");
                                }}
                                required
                                error={errors.taluk}
                                label="Taluk"
                                placeholder="Select your taluk"
                                options={
                                    watchDistrict ? getTaluksByDistrict(watchDistrict) : []
                                }
                                disabled={!watchDistrict}
                            />

                            {/* Village - Options depend on watchDistrict and watchTaluk */}
                            <Dropdown
                                {...register("village")}
                                required
                                error={errors.village}
                                label="Village"
                                placeholder="Select your village"
                                options={
                                    watchDistrict && watchTaluk
                                        ? getVillagesByTaluk(watchDistrict, watchTaluk)
                                        : []
                                }
                                disabled={!watchTaluk}
                            />
                        </div>
                        <div className="mt-4 sm:mt-6 max-w-7xl grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                            <TextField
                                {...register("pincode")}
                                required
                                type="text"
                                label="Pincode"
                                placeholder="Enter your pincode"
                                error={errors.pincode}
                            />
                            <TextField
                                {...register("permanentAddress")}
                                required
                                isDescriptive
                                label="Permanent Address"
                                placeholder="Enter your permanent address"
                                error={errors.permanentAddress}
                            />
                        </div>
                    </div>

                    {/* Parent/Guardian Details Section */}
                    <div className="relative">
                        <div className="flex items-center justify-between mb-6 pb-4 border-b border-nss-200">
                            <h3 className="text-xl font-isans font-semibold text-nss-800 tracking-tight">
                                4. Parent/Guardian Details
                            </h3>
                            {!errors.parent && !errors.parentContact && watch('parent') && watch('parentContact') && (
                                <CheckCircle2 className="w-5 h-5 text-tree-600 animate-fadeIn" />
                            )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <TextField
                                {...register("parent")}
                                required
                                label="Parent/Guardian Name"
                                placeholder="Enter parent/guardian name"
                                error={errors.parent}
                            />
                            <TextField
                                {...register("parentContact")}
                                required
                                type="tel"
                                label="Parent/Guardian Contact"
                                placeholder="Enter parent/guardian contact"
                                error={errors.parentContact}
                            />
                        </div>
                    </div>

                    {/* Documents Section */}
                    <div className="relative">
                        <div className="flex items-center justify-between mb-6 pb-4 border-b border-nss-200">
                            <h3 className="text-xl font-isans font-semibold text-nss-800 tracking-tight">
                                5. Documents
                            </h3>
                            {!errors.photo && !errors.signature && watchPhoto && watchSignature && (
                                <CheckCircle2 className="w-5 h-5 text-tree-600 animate-fadeIn" />
                            )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <ImagePreviewFileUpload
                                id="photo-upload"
                                label="Photo"
                                uploadText="Upload a recent passport size photograph"
                                maxSize="2MB"
                                uploadedFiles={watchPhoto ? [watchPhoto] : []}
                                onFilesChange={(files) => {
                                    if (files.length > 0) {
                                        setValue("photo", files[0]);
                                    } else {
                                        setValue("photo", undefined as any);
                                    }
                                }}
                                supportedFormats="JPEG, PNG"
                                multiple={false}
                                accept="image/jpeg,image/png,image/jpg"
                                error={errors.photo as any}
                            />
                            <ImagePreviewFileUpload
                                id="signature-upload"
                                label="Signature"
                                uploadText="Upload your signature on white paper"
                                maxSize="2MB"
                                uploadedFiles={watchSignature ? [watchSignature] : []}
                                onFilesChange={(files) => {
                                    if (files.length > 0) {
                                        setValue("signature", files[0]);
                                    } else {
                                        setValue("signature", undefined as any);
                                    }
                                }}
                                supportedFormats="JPEG, PNG"
                                multiple={false}
                                accept="image/jpeg,image/png,image/jpg"
                                error={errors.signature as any}
                            />
                        </div>
                    </div>

                    {/* Languages Known Section */}
                    <div className="relative">
                        <div className="flex items-center justify-between mb-6 pb-4 border-b border-nss-200">
                            <h3 className="text-xl font-isans font-semibold text-nss-800 tracking-tight">
                                6. Languages Known
                            </h3>
                            {!errors.languagesKnown && watch('languagesKnown') && watch('languagesKnown').length > 0 && (
                                <CheckCircle2 className="w-5 h-5 text-tree-600 animate-fadeIn" />
                            )}
                        </div>
                        <div className="flex flex-wrap gap-4 sm:gap-6">
                            {languages.map((lang) => (
                                <label
                                    key={lang}
                                    className="flex items-center space-x-2 sm:space-x-3 cursor-pointer"
                                >
                                    <input
                                        type="checkbox"
                                        value={lang}
                                        {...register("languagesKnown")}
                                        className="h-5 w-5 text-nss-600 border-nss-300 rounded focus:ring-nss-500 transition-colors"
                                    />
                                    <span className="text-gray-700">{lang}</span>
                                </label>
                            ))}
                        </div>
                        {errors.languagesKnown && (
                            <div className="mt-2 text-sm bg-blood-50 border border-blood-200 text-blood-700 px-4 py-3 rounded-lg flex items-center space-x-2">
                                <div className="w-4 h-4 bg-blood-500 rounded-full flex-shrink-0"></div>
                                <span>{errors.languagesKnown.message}</span>
                            </div>
                        )}
                    </div>

                    {/* Additional Information Section (Optional) */}
                    <div className="relative">
                        <div className="flex items-baseline justify-between mb-2 pb-4 border-b border-nss-200">
                            <h3 className="text-xl font-isans font-semibold text-nss-800 tracking-tight">
                                7. Additional Information
                            </h3>
                            <span className="text-sm text-nss-500 uppercase tracking-wider font-semibold">Optional</span>
                        </div>
                        <p className="text-sm text-gray-500 mb-4 sm:mb-6">
                            These fields are optional but help us understand you better.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                            <TextField
                                {...register("areaOfInterest")}
                                label="Area of Interest"
                                placeholder="e.g. Social work, Environment, Education"
                                error={errors.areaOfInterest}
                            />
                            <TextField
                                {...register("hobbies")}
                                label="Hobbies"
                                placeholder="e.g. Reading, Painting, Sports"
                                error={errors.hobbies}
                            />
                            <TextField
                                {...register("priorExperience")}
                                label="Prior Experience in Volunteering"
                                placeholder="Describe any previous volunteering experience"
                                error={errors.priorExperience}
                            />
                            <TextField
                                {...register("culturalTalents")}
                                label="Cultural Talents"
                                placeholder="e.g. Singing, Dancing, Drama"
                                error={errors.culturalTalents}
                            />
                            <Dropdown
                                {...register("campInterest")}
                                label="Interested in Camps (State / National / International)?"
                                placeholder="Select an option"
                                options={["Yes", "No"]}
                                error={errors.campInterest}
                            />
                        </div>
                    </div>

                    <div className="pt-6">
                        <FilledButton
                            type="submit"
                            variant="primary"
                            size="lg"
                            disabled={isSubmitting || isLoading}
                            className="w-full sm:w-auto min-w-[240px] float-right bg-nss-600 hover:bg-nss-700 text-white px-8 py-4 text-lg font-medium shadow-sm transition-all duration-200 ease-in-out hover:shadow-md active:scale-[0.98]"
                        >
                            {isSubmitting || isLoading ? (
                                <div className="flex items-center justify-center space-x-2">
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    <span>{loadingStep || "Submitting..."}</span>
                                </div>
                            ) : (
                                "Submit Registration"
                            )}
                        </FilledButton>
                        {/* Clear float */}
                        <div className="clear-both"></div>
                    </div>
                </form>
            </div>
            <div className="mt-16">
                <Footer />
            </div>
        </div>
    );
};

export default VolunteerRegistrationPage;
