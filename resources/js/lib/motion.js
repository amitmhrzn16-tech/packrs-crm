/** How things move here, in one place. Movement answers a press or shows where something went; it never makes anybody wait. */
export const spring = { type: 'spring', stiffness: 420, damping: 36 };
export const quick = { duration: 0.18, ease: [0.22, 1, 0.36, 1] };
export const arrive = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: quick };
