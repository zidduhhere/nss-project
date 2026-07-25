import { useNavigate } from 'react-router-dom';
import { Home, AlertTriangle, WifiOff, ShieldX, Clock, MailCheck, UserX, ShieldAlert } from 'lucide-react';
import { TextField, Button } from '@/components/ui';
import { useState } from 'react';
import z from 'zod';
import { UseAuthContext } from '@/context/AuthContext';
import { loginSchema } from '@/types/LoginSchema';
import { AuthLoginError, type AuthErrorCode } from '@/services/errors';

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
        hint: 'Check your inbox for a verification link and click it before signing in.',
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

// ── Variant styles ─────────────────────────────────────────────────────────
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

// ── Component ──────────────────────────────────────────────────────────────
interface LoginError {
    code: AuthErrorCode | 'ZOD' | 'GENERIC';
    title: string;
    hint?: string;
    variant: ErrorVariant;
    Icon: React.ElementType;
}

export default function LoginLeftSide() {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [loginError, setLoginError] = useState<LoginError | null>(null);
    const [shakeKey, setShakeKey] = useState(0);

    const { signInUser } = UseAuthContext();

    const triggerShake = () => setShakeKey(k => k + 1);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoginError(null);
        try {
            await loginSchema.parseAsync({ email, password });

            setIsLoading(true);
            const result = await signInUser(email, password);

            // Navigate based on the user role
            if (result.role === 'student') navigate('/dashboard/student');
            else if (result.role === 'unit') navigate('/dashboard/unit');
            else if (result.role === 'admin') navigate('/dashboard/admin');
            else if (result.role === 'flagship_admin') navigate('/dashboard/flagship-admin');
            else if (result.role === 'rco') navigate('/dashboard/rco');
            else {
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
        <div className="flex items-center justify-center w-full p-8">
            <div className="w-full max-w-md">
                {/* Back to Home */}
                <button
                    onClick={() => navigate('/')}
                    className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6 transition-colors"
                >
                    <Home className="w-4 h-4" />
                    <span className="text-sm font-medium">Back to Home</span>
                </button>

                {/* Shake wrapper — re-mounts on each failed attempt */}
                <div key={shakeKey} style={{ animation: shakeKey > 0 ? 'loginShake 0.4s ease' : 'none' }}>
                    <form onSubmit={handleSubmit} className="w-full space-y-6">
                        <div className="space-y-4">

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

                            <TextField
                                label="Email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="Enter your email"
                                name="identifier"
                                type="text"
                                className="text-black"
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
                            
                            <div className="flex justify-end mt-1">
                                <button
                                    type="button"
                                    onClick={() => navigate('/forgot-password')}
                                    className="text-sm text-nss-600 hover:text-nss-700 font-medium"
                                >
                                    Forgot Password?
                                </button>
                            </div>
                        </div>

                        <Button
                            type="submit"
                            variant="primary"
                            size="md"
                            disabled={isLoading}
                            isLoading={isLoading}
                        >
                            Sign In
                        </Button>

                        <div className="text-center space-y-3 pt-2">
                            <div className="text-sm text-nss-600">
                                Need an account?{' '}
                                <button
                                    type="button"
                                    onClick={() => navigate('/register')}
                                    className="font-bold text-nss-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-nss-500/40"
                                >
                                    Register
                                </button>
                            </div>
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