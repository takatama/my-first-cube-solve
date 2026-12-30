export const clamp=x=>Math.max(0,Math.min(1,x));
export const ease=x=>clamp(x)**2*(3-2*clamp(x));
