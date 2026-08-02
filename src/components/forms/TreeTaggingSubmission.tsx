import { TreePine } from "lucide-react";
import TextField from "@/components/ui/TextField";
import Button from "@/components/ui/Button";
import { ImagePreviewFileUpload } from "@/components/common";
import { FieldError, useForm } from "react-hook-form";
import { useState } from "react";
import { activitySubmissionService } from "@/services/activitySubmissionService";
import { UseAuthContext } from "@/context/AuthContext";
import SuccessModal from "@/components/common/SuccessModal";
import { Alert, AlertDescription } from "@/components/shadcn/alert";

interface TreeTaggingFormValues {
  treesPlanted: string;
  screenshot: File[] | null;
}

interface TreeTaggingSubmissionProps {
  onSuccess?: () => void;
}

const TreeTaggingSubmission = ({
  onSuccess,
}: TreeTaggingSubmissionProps = {}) => {
  const { session } = UseAuthContext();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isDirty },
    setValue,
    reset,
  } = useForm<TreeTaggingFormValues>({
    defaultValues: {
      treesPlanted: "",
      screenshot: null,
    },
  });

  register("screenshot", {
    validate: (files) =>
      (files && files.length > 0) || "Screenshot is required",
  });

  const watchScreenshot = watch("screenshot");

  const onSubmit = async (data: TreeTaggingFormValues) => {
    if (!session?.user?.id) {
      setSubmitError("You must be logged in to submit.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await activitySubmissionService.submitTreeTagging(
        {
          treesPlanted: Number(data.treesPlanted),
          screenshot: data.screenshot?.[0] || null,
        },
        session.user.id,
      );

      setShowSuccess(true);
      reset();

      if (onSuccess) {
        setTimeout(() => onSuccess(), 2000);
      }
    } catch (err: any) {
      console.error("Submission error:", err);
      setSubmitError(
        err.message || "Failed to submit tree tagging. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (showSuccess) {
    return (
      <SuccessModal
        title="Submission Successful!"
        message="Your tree tagging activity has been submitted for review. You'll be notified once it's approved."
        onClose={() => setShowSuccess(false)}
      />
    );
  }

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-3xl shadow-xl overflow-hidden">
      {/* Header with Icon */}
      <div className="text-center px-8 pt-8 pb-6">
        <div className="flex items-center justify-center mb-4">
          <div className="bg-tree-50 p-4 rounded-full">
            <TreePine className="w-8 h-8 text-tree-600" />
          </div>
        </div>
        <h2 className="text-3xl font-bold text-gray-900 mb-2">
          Tree Tagging Submission
        </h2>
        <p className="text-gray-600">
          Submit your tree plantation details for NSS points
        </p>
      </div>

      {/* Form */}
      <div className="px-8 pb-8">
        {submitError && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Trees Planted */}
          <TextField
            {...register("treesPlanted", {
              required: "Number of trees is required",
              min: { value: 1, message: "At least 1 tree required" },
            })}
            label="Number of Trees *"
            type="number"
            min="1"
            placeholder="Enter number of trees planted"
            error={errors.treesPlanted}
          />

          {/* Screenshot Upload */}
          <ImagePreviewFileUpload
            uploadedFiles={watchScreenshot || []}
            onFilesChange={(files) => {
              setValue("screenshot", files, {
                shouldValidate: true,
                shouldDirty: true,
              });
            }}
            accept="image/*"
            multiple={false}
            label="Screenshot of Tree Tagging Portal *"
            uploadText="Click to upload screenshot"
            supportedFormats="JPG, JPEG, PNG"
            maxSize="10MB"
            uploadButtonColor="green"
            id="tree-tagging-screenshot-upload"
            error={errors.screenshot as FieldError}
          />

          {/* Submit Button */}
          <Button
            type="submit"
            isLoading={isSubmitting}
            loadingText="Submitting..."
            disabled={!isDirty || isSubmitting}
            className="w-full bg-tree-500 hover:bg-tree-600 text-white py-4 rounded-xl font-semibold text-lg"
          >
            Submit Tree Tagging
          </Button>
        </form>
      </div>
    </div>
  );
};

export default TreeTaggingSubmission;
