"use client";

import { CacheProvider } from "@chakra-ui/next-js";
import { ChakraProvider } from "@chakra-ui/react";
import { ReactNode, useSyncExternalStore } from "react";
import { theme } from "@/lib/theme";

type ProvidersProps = {
  children: ReactNode;
};

export function Providers({ children }: ProvidersProps) {
  const montado = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  if (!montado) {
    return <div style={{ minHeight: "100vh", background: "#070b18" }} suppressHydrationWarning />;
  }

  return (
    <CacheProvider>
      <ChakraProvider theme={theme}>{children}</ChakraProvider>
    </CacheProvider>
  );
}
