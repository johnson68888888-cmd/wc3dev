// A speculative click can be refused by the authority. UI that reads the result runs only after it commits.
// No callback is part of a recorded command or posted to a worker.
type Send<C> = (c: C, committed?: () => void) => string;
interface PlayerInput<C> {
  command: Send<C>;
  routeInput: (route?: Send<C>) => void;
  lockCommands: (reason: string) => void;
}
export function playerInput<C>(local: (c: C) => string | null): PlayerInput<C> {
  let locked = '';
  let route: Send<C> | undefined;
  return {
    command(c, committed) {
      if (locked) return locked;
      if (route) return route(c, committed);
      const why = local(c);
      if (!why) committed?.();
      return why ?? '';
    },
    routeInput(send) {
      route = send;
    },
    lockCommands(reason) {
      locked = reason;
    },
  };
}
