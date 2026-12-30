export const recoveryCookie='sopaan-password-recovery'
export const recoveryOptions={httpOnly:true,sameSite:'lax' as const,secure:process.env.NODE_ENV==='production',path:'/',maxAge:900}

// Supabase recovery token hashes are opaque URL-safe strings; bound input size.
export function validRecoveryToken(value:unknown):value is string{return typeof value==='string'&&/^[A-Za-z0-9_-]{16,256}$/.test(value)}
