import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, UserPlus, Home, AlertTriangle, WifiOff, ShieldX, Clock, MailCheck, UserX, ShieldAlert } from 'lucide-react';
import { TextField, FilledButton } from '@/components/ui';
import { UseAuthContext } from '@/context/AuthContext';
import { loginSchema } from '@/types/LoginSchema';
import { AuthLoginError, type AuthErrorCode } from '@/services/errors';
import z from 'zod';

// ── Per-code error config ──────────────────────────────────────────────────
type ErrorVariant = 'error' | 'warning' | 'info';

interface AuthErrorDisplay {
    title: string;
    hint: string;
    variant: ErrorVariant;
    Icon: React.ElementType;
}

const AUTH_ERROR_CONFIG: Record<AuthErrorCode, AuthErrorDisplay> = {
    INVALID_CREDENTIALS: {
        title: 'Incorrect email or password.',
        hint: 'Double-check your credentials and try again.',
        variant: 'error',
        Icon: ShieldX,
    },
    USER_NOT_FOUND: {
        title: 'No account found with that email.',
        hint: 'Check for typos, or register a new account below.',
        variant: 'error',
        Icon: UserX,
    },
    EMAIL_NOT_CONFIRMED: {
        title: 'Email not verified.',
        hint: 'Check your inbox for a verification link before signing in.',
        variant: 'warning',
        Icon: MailCheck,
    },
    ACCOUNT_DISABLED: {
        title: 'Your account has been disabled.',
        hint: 'Contact the NSS admin for assistance.',
        variant: 'error',
        Icon: ShieldAlert,
    },
    RATE_LIMITED: {
        title: 'Too many login attempts.',
        hint: 'Please wait a few minutes before trying again.',
        variant: 'warning',
        Icon: Clock,
    },
    NETWORK_ERROR: {
        title: 'Network error — could not reach the server.',
        hint: 'Check your internet connection and try again.',
        variant: 'info',
        Icon: WifiOff,
    },
    ROLE_NOT_ASSIGNED: {
        title: 'Your account has no role assigned.',
        hint: 'Contact the NSS admin to have your account configured.',
        variant: 'warning',
        Icon: AlertTriangle,
    },
    AUTH_UNKNOWN: {
        title: 'Authentication failed.',
        hint: 'Please try again or contact support.',
        variant: 'error',
        Icon: ShieldX,
    },
};

const VARIANT_STYLES: Record<ErrorVariant, { bg: string; border: string; titleColor: string; hintColor: string; iconColor: string }> = {
    error: {
        bg: 'bg-red-50',
        border: 'border-red-200',
        titleColor: 'text-red-800',
        hintColor: 'text-red-600',
        iconColor: 'text-red-500',
    },
    warning: {
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        titleColor: 'text-amber-800',
        hintColor: 'text-amber-600',
        iconColor: 'text-amber-500',
    },
    info: {
        bg: 'bg-blue-50',
        border: 'border-blue-200',
        titleColor: 'text-blue-800',
        hintColor: 'text-blue-600',
        iconColor: 'text-blue-500',
    },
};

interface LoginError {
    code: AuthErrorCode | 'ZOD' | 'GENERIC';
    title: string;
    hint?: string;
    variant: ErrorVariant;
    Icon: React.ElementType;
}

// ── Component ──────────────────────────────────────────────────────────────
export default function MobileLoginView() {
    const navigate = useNavigate();
    const { signInUser } = UseAuthContext();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [loginError, setLoginError] = useState<LoginError | null>(null);
    const [shakeKey, setShakeKey] = useState(0);

    const triggerShake = () => setShakeKey(k => k + 1);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoginError(null);
        try {
            await loginSchema.parseAsync({ email, password });

            setIsLoading(true);
            const result = await signInUser(email, password);

            // Navigate based on user role
            const roleRoutes: Record<string, string> = {
                student: '/dashboard/student',
                unit: '/dashboard/unit',
                admin: '/dashboard/admin',
                flagship_admin: '/dashboard/flagship-admin',
                rco: '/dashboard/rco',
            };

            if (result.role && roleRoutes[result.role]) {
                navigate(roleRoutes[result.role]);
            } else {
                setLoginError({
                    code: 'GENERIC',
                    title: 'Unknown user role.',
                    hint: 'Please contact support.',
                    variant: 'error',
                    Icon: ShieldX,
                });
                triggerShake();
            }
        } catch (error) {
            triggerShake();
            if (error instanceof z.ZodError) {
                setLoginError({
                    code: 'ZOD',
                    title: error.issues.map(i => i.message).join(' · '),
                    variant: 'warning',
                    Icon: AlertTriangle,
                });
            } else if (error instanceof AuthLoginError) {
                const cfg = AUTH_ERROR_CONFIG[error.code];
                setLoginError({
                    code: error.code,
                    title: cfg.title,
                    hint: cfg.hint,
                    variant: cfg.variant,
                    Icon: cfg.Icon,
                });
            } else if (error instanceof Error) {
                setLoginError({
                    code: 'GENERIC',
                    title: error.message,
                    hint: 'Please try again or contact support.',
                    variant: 'error',
                    Icon: ShieldX,
                });
            } else {
                setLoginError({
                    code: 'GENERIC',
                    title: 'An unexpected error occurred.',
                    hint: 'Please try again.',
                    variant: 'error',
                    Icon: ShieldX,
                });
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-nss-600 via-nss-800 to-indigo-700 flex flex-col">
            {/* Back to Home Button */}
            <div className="pt-4 px-6">
                <button
                    onClick={() => navigate('/')}
                    className="flex items-center gap-2 text-white/80 hover:text-white transition-colors"
                >
                    <Home className="w-4 h-4" />
                    <span className="text-sm font-medium">Back to Home</span>
                </button>
            </div>

            {/* Header */}
            <div className="pt-4 pb-6 px-6">
                <div className="flex flex-col items-center space-y-3">
                    <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shadow-lg">
                        <LogIn className="w-8 h-8 text-white" />
                    </div>
                    <div className="text-center">
                        <h1 className="text-white text-3xl font-bold font-isans">NSS Portal</h1>
                        <p className="text-white/70 text-sm mt-1 font-isans">Sign in to continue</p>
                    </div>
                </div>
            </div>

            {/* Login Form Card */}
            <div className="flex-1 bg-white rounded-t-[2rem] shadow-2xl p-6 overflow-y-auto">
                {/* Shake wrapper */}
                <div key={shakeKey} style={{ animation: shakeKey > 0 ? 'loginShake 0.4s ease' : 'none' }}>
                    <form onSubmit={handleSubmit} className="max-w-md mx-auto space-y-6">

                        {/* ── Rich error alert ── */}
                        {loginError && (() => {
                            const styles = VARIANT_STYLES[loginError.variant];
                            const Icon = loginError.Icon;
                            return (
                                <div className={`rounded-lg border p-3.5 ${styles.bg} ${styles.border}`}>
                                    <div className="flex items-start gap-3">
                                        <Icon className={`w-5 h-5 mt-0.5 flex-shrink-0 ${styles.iconColor}`} />
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-sm font-semibold leading-snug ${styles.titleColor}`}>
                                                {loginError.title}
                                            </p>
                                            {loginError.hint && (
                                                <p className={`text-xs mt-1 leading-snug ${styles.hintColor}`}>
                                                    {loginError.hint}
                                                </p>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setLoginError(null)}
                                            className={`flex-shrink-0 ml-1 ${styles.titleColor} opacity-60 hover:opacity-100 transition-opacity`}
                                            aria-label="Dismiss error"
                                        >
                                            <span className="text-lg leading-none">&times;</span>
                                        </button>
                                    </div>
                                </div>
                            );
                        })()}

                        {/* Input Fields */}
                        <div className="space-y-4">
                            <TextField
                                label="Email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="Enter your email"
                                name="email"
                                type="email"
                            />
                            <TextField
                                label="Password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter your password"
                                name="password"
                                type="password"
                                showPasswordToggle
                                showPassword={false}
                            />
                        </div>

                        {/* Submit Button */}
                        <FilledButton
                            type="submit"
                            variant="primary"
                            size="lg"
                            disabled={isLoading}
                            isLoading={isLoading}
                            loadingText="Signing in..."
                            className="w-full"
                        >
                            <div className="flex items-center justify-center gap-2">
                                <LogIn className="w-5 h-5" />
                                <span>Sign In</span>
                            </div>
                        </FilledButton>

                        {/* Divider */}
                        <div className="relative py-4">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-gray-200"></div>
                            </div>
                            <div className="relative flex justify-center text-sm">
                                <span className="bg-white px-4 text-gray-500">New to NSS?</span>
                            </div>
                        </div>

                        {/* Action Links */}
                        <div className="space-y-3">
                            <button
                                type="button"
                                onClick={() => navigate('/register')}
                                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-nss-50 text-nss-700 rounded-full font-semibold hover:bg-nss-100 transition-colors shadow-sm"
                            >
                                <UserPlus className="w-5 h-5" />
                                <span>Create Account</span>
                            </button>
                        </div>
                    </form>
                </div>

                {/* Shake keyframe */}
                <style>{`
                    @keyframes loginShake {
                        0%, 100% { transform: translateX(0); }
                        20%       { transform: translateX(-6px); }
                        40%       { transform: translateX(6px); }
                        60%       { transform: translateX(-4px); }
                        80%       { transform: translateX(4px); }
                    }
                `}</style>
            </div>
        </div>
    );
}
