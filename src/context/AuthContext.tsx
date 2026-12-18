import { FormFields } from "@/types/StudentFormSchema";
import supabase from "@/services/supabase";
import { AuthLoginError, parseSupabaseAuthError } from "@/services/errors";
import { Session } from "@supabase/supabase-js";
import { useContext, useState, createContext, PropsWithChildren, useEffect } from "react";
import { AuthContextType, RoleResult } from "./authContextTypes";

const AuthContext = createContext<AuthContextType | null>(null);

type AuthProviderProps = PropsWithChildren<{}>;




function buildRoleResult(data: Record<string, any> | null): RoleResult {
    if (!data) return { role: 'student' };
    const { role, unit_id, certificate_type, allowed_colleges, created_by } = data;
    if (role === 'unit') return { role: 'unit', unit_id: unit_id ?? '' };
    if (role === 'flagship_admin') return { role: 'flagship_admin', certificate_type: certificate_type ?? '' };
    if (role === 'rco') return { role: 'rco', allowed_colleges: allowed_colleges ?? [], created_by: created_by ?? '' };
    if (role === 'admin') return { role: 'admin' };
    return { role: 'student' };
}

function trackLoginForFeed() {
    void supabase.functions.invoke('login-feed', {
        body: { action: 'track' },
    }).then(({ error }) => {
        if (error) console.warn('Failed to record login for daily feed:', error);
    }).catch((error) => {
        console.warn('Failed to record login for daily feed:', error);
    });
}

export const AuthProvider = ({ children }: AuthProviderProps) => {

    const [session, setSession] = useState<Session | null>(null);
    const [role, setRole] = useState<RoleResult | null>(null);
    const [loading, setLoading] = useState(true);


    useEffect(() => {
        let isMounted = true;

        const fetchSessionAndSetRole = async () => {
            setLoading(true);
            try {
                const { data } = await supabase.auth.getSession();
                if (data.session && isMounted) {
                    setSession(data.session);
                    const fetched_role = (await supabase.from("profiles").select("role, unit_id, certificate_type, allowed_colleges, created_by").eq("id", data.session.user.id).single());
                    const roleName = fetched_role.data?.role;
                    const unitId = fetched_role.data?.unit_id;

                    if (roleName && isMounted) {
                        setRole(buildRoleResult(fetched_role.data));
                    }
                    else if (isMounted) {
                        setRole(null);
                        setSession(null);
                        throw new Error("User role not found. Contact admin.");
                    }
                }
            } catch (e) {
                console.error("Error fetching session:", e);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchSessionAndSetRole();

        const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
            if (!isMounted) return;
            setSession(session);
            if (!session) {
                setRole(null);
            }
            else {
                supabase.from("profiles").select("role, unit_id, certificate_type, allowed_colleges, created_by").eq("id", session.user.id).single().then(({data}) => {
                    if (!isMounted) return;
                    const roleName = data?.role;
                    if (roleName) {
                        setRole(buildRoleResult(data));
                    }
                });
            }
        });

        return () => {
            isMounted = false;
            authListener.subscription.unsubscribe();
        };
    }, []);

    const signUpUser = async (student: FormFields) => {

        try {
            setLoading(true);
            const { data, error } = await supabase.auth.signUp(
                {
                    email: student.email,
                    password: student.password,
                    options: {
                        data: {
                            display_name: student.full_name,
                            mobile: student.mobile,
                            ktu_id: student.ktu_id,
                            college_id: student.college.toLowerCase(),
                            full_name: student.full_name,
                        }
                    }
                });

            if (error) {
                throw error;
            }

            if (!data.session) {
                throw new Error("No session returned after sign-up, check the credentials");
            }

            setSession(data.session);
            setRole({ role: 'student' } as const);

            // Return the session data so the form can use it
            return data;

        } catch (error) {
            console.error('Sign-up error:', error);
            throw error;
        }
        finally {
            setLoading(false);
        }


    }

    async function signInUser(email: string, password: string): Promise<RoleResult> {
        try {
            setLoading(true);
            const { data, error } = await supabase.auth.signInWithPassword({ email, password });

            // If Supabase returned an auth error, parse it into a typed AuthLoginError
            // so the UI can display a specific, actionable message.
            if (error) {
                throw parseSupabaseAuthError(error);
            }

            //User ID is extracted from the session object.
            const userId = data.session?.user.id;

            //Check if userId is null or undefined and throw an error if it is.
            if (!userId) {
                throw new AuthLoginError(
                    'Authentication failed. No session was created.',
                    'AUTH_UNKNOWN',
                    'Please try again or contact support.'
                );
            }

            //The session is set which is accessible to the entire app via context.
            setSession(data.session);

            //Refresh the session to get the updated JWT with role claim.
            const newRes = await supabase.auth.refreshSession();

            // If session refresh failed, sign out and throw error
            if (newRes.error || !newRes.data.session) {
                await supabase.auth.signOut();
                throw new AuthLoginError(
                    'Your account has no role assigned.',
                    'ROLE_NOT_ASSIGNED',
                    'Contact the NSS admin to have your account configured.'
                );
            }

            setSession(newRes.data.session);

            //Extract the role from the profiles table
            const { data: role } = await supabase
                .from("profiles")
                .select("role, unit_id, certificate_type, allowed_colleges, created_by")
                .eq("id", userId)
                .single();

            //assign the role to the state variable by checking the unit condition
            if (role) {
                setRole(buildRoleResult(role));
            } else {
                setRole(null);
            }

            //Throws an error if role is null or undefined
            if (!role) {
                throw new AuthLoginError(
                    'Your account has no role assigned.',
                    'ROLE_NOT_ASSIGNED',
                    'Contact the NSS admin to have your account configured.'
                );
            }

            trackLoginForFeed();
            return role;

        }
        catch (e) {
            console.error('Sign-in error:', e);
            throw e;
        }
        finally {
            setLoading(false);
        }
    }

    //This function handles logout for the user
    const logoutUser = async (): Promise<void> => {
        try {
            setLoading(true);
            await supabase.auth.signOut();
            setSession(null);
        } catch (error) {
            console.error('Logout error:', error);
            throw error;
        }
        finally {
            setLoading(false);
        }
    }
    return <AuthContext.Provider value={{ session, signUpUser, signInUser, logoutUser, role, loading }}>{children}</AuthContext.Provider>;
}


export function UseAuthContext() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("UseAuthContext must be used within an AuthProvider");
    }
    return context;
}