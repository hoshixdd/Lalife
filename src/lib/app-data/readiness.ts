import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type ConnectorReadiness = { ready: boolean };

const emptyInput = z.object({}).strict();

export const getConnectorReadiness = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (input == null) return {};
    const parsed = emptyInput.safeParse(input);
    if (!parsed.success) throw new Error("That request wasn’t valid.");
    return parsed.data;
  })
  .handler(async (): Promise<ConnectorReadiness> => {
    const { isConnectorTokenReady } = await import("./client.server.ts");
    return { ready: isConnectorTokenReady() };
  });
