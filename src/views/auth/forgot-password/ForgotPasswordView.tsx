import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import supabase from '@/services/supabase';
import { Mail, CheckCircle, AlertCircle, ArrowLeft, Info } from 'lucide-react';

export default function ForgotPasswordView() {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!email) {
            setError('Please enter your email address');
            return;
        }

        try {
            setLoading(true);
            const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/auth/reset-password`,
            });

            if (resetError) throw resetError;

            setSuccess(true);
        } catch (err: any) {
            setError(err.message || 'Failed to send password reset email');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-nss-50 via-white to-nss-100/30 font-isans flex items-center justify-center px-6">
            <div className="w-full max-w-md">
                <div className="bg-white rounded-2xl shadow-xl border border-secondary-100 p-8">
                    {/* Header */}
                    <div className="text-center mb-8">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-nss-500 to-nss-700 flex items-center justify-center shadow-lg">
                            <Mail className="w-8 h-8 text-white" />
                        </div>
                        <h1 className="text-2xl font-bold text-secondary-900">Forgot Password?</h1>
                        <p className="text-secondary-500 mt-2 text-sm">Enter your login email address and we'll send you a link to reset your password.</p>
                    </div>

                    {/* PO custom email notice */}
                    <div className="flex items-start gap-3 p-4 mb-6 rounded-xl bg-nss-50 border border-nss-200 text-nss-800">
                        <Info className="w-5 h-5 flex-shrink-0 mt-0.5" />
                        <p className="text-sm">
                            This only works if you have already changed your Program Officer (PO) login email to your custom PO email. If you're still using the original auto-generated email, contact the NSS admin to reset your password instead.
                        </p>
                    </div>

                    {/* Success State */}
                    {success ? (
                        <div className="text-center space-y-6">
                            <div className="flex flex-col items-center gap-3 p-6 rounded-xl bg-green-50 border border-green-200 text-green-700">
                                <CheckCircle className="w-10 h-10 flex-shrink-0 mb-2" />
                                <h3 className="text-lg font-semibold">Check your email</h3>
                                <p className="text-sm font-medium">We've sent a password reset link to <strong className="break-all">{email}</strong>.</p>
                            </div>
                            <button
                                onClick={() => navigate('/login')}
                                className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-nss-600 hover:text-nss-700 transition-colors"
                            >
                                <ArrowLeft className="w-4 h-4" />
                                Back to Login
                            </button>
                        </div>
                    ) : (
                        /* Form */
                        <form onSubmit={handleSubmit} className="space-y-5">
                            {error && (
                                <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700">
                                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                                    <p className="text-sm font-medium">{error}</p>
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-sm font-medium text-secondary-800">Email Address</label>
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full rounded-lg border border-nss-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-nss-500 bg-nss-50"
                                    placeholder="Enter your email"
                                    disabled={loading}
                                    required
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-3 rounded-full bg-nss-600 hover:bg-nss-700 disabled:bg-nss-300 text-white text-sm font-medium transition-colors shadow-md hover:shadow-lg flex justify-center items-center gap-2"
                            >
                                {loading ? 'Sending...' : 'Send Reset Link'}
                            </button>
                            
                            <div className="text-center mt-6">
                                <button
                                    type="button"
                                    onClick={() => navigate(-1)}
                                    className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-secondary-500 hover:text-secondary-800 transition-colors"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    Back
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
