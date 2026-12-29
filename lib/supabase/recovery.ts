export const recoveryCookie='sopaan-password-recovery'
export const recoveryOptions={httpOnly:true,sameSite:'lax' as const,secure:process.env.NODE_ENV==='production',path:'/',maxAge:900}
