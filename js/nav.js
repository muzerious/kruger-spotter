// A hook the router fills in so a screen can ask for itself to be redrawn.
export let refresh = () => {};
export const setRefresh = (f) => { refresh = f; };
