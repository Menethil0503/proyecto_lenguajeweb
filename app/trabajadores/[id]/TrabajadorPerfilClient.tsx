"use client";

import {
  Alert,
  AlertIcon,
  Badge,
  Box,
  Button,
  Container,
  Flex,
  Heading,
  HStack,
  Input,
  Spinner,
  Text,
  VStack,
} from "@chakra-ui/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FaArrowLeft, FaCheckCircle, FaSyncAlt } from "react-icons/fa";
import type { ServicioResumenQR } from "@/src/lib/trabajadores-qr";
import { TarjetaServicioQr } from "./TarjetaServicioQr";

type PerfilResponse = {
  trabajador: {
    id: string;
    nombre: string;
    activo: boolean;
    qrTokenIniciar: string;
    qrTokenFinalizar: string;
  };
  serviciosActivos: ServicioResumenQR[];
  completadosHoy: ServicioResumenQR[];
  sugerenciaHostLan: string | null;
  hostsLan?: { nombre: string; ip: string }[];
  urlTunnelPublica?: string | null;
};

function formatearHoraIso(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function TrabajadorPerfilClient({ trabajadorId }: { trabajadorId: string }) {
  const [perfil, setPerfil] = useState<PerfilResponse | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [baseUrlPersonalizada, setBaseUrlPersonalizada] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const respuesta = await fetch(`/api/trabajadores/${encodeURIComponent(trabajadorId)}`, {
        cache: "no-store",
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        setError(datos.error ?? "No se pudo cargar el perfil del trabajador.");
        setPerfil(null);
        return;
      }
      setPerfil(datos as PerfilResponse);
      setError("");
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setCargando(false);
    }
  }, [trabajadorId]);

  useEffect(() => {
    void cargar();
    const intervalo = setInterval(() => {
      void cargar();
    }, 3000);
    return () => clearInterval(intervalo);
  }, [cargar]);

  const originActual = typeof window !== "undefined" ? window.location.origin : "";

  const esLocalhost = useMemo(
    () => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(originActual),
    [originActual],
  );

  const urlLanSugerida = useMemo(() => {
    const ip = perfil?.sugerenciaHostLan;
    if (!ip || typeof window === "undefined") return null;
    const protocolo = window.location.protocol || "http:";
    const puerto = window.location.port ? `:${window.location.port}` : "";
    return `${protocolo}//${ip}${puerto}`;
  }, [perfil?.sugerenciaHostLan]);

  const urlTunnelPublica = perfil?.urlTunnelPublica ?? null;
  const baseUrl =
    baseUrlPersonalizada ??
    (esLocalhost ? (urlTunnelPublica || urlLanSugerida || originActual) : originActual);

  const activos = perfil?.serviciosActivos ?? [];
  const completadosHoy = perfil?.completadosHoy ?? [];
  const tieneEnProceso = activos.some((r) => r.estado === "en_proceso");

  return (
    <Box
      minH="100vh"
      bg="radial-gradient(1200px 700px at 30% -10%, #123052 0%, #070b18 55%)"
      color="white"
      py={{ base: 6, md: 10 }}
    >
      <Container maxW="container.lg">
        <Flex justify="space-between" align="center" wrap="wrap" gap={3} mb={6}>
          <Button
            as={Link}
            href="/trabajadores"
            variant="ghost"
            size="sm"
            leftIcon={<FaArrowLeft />}
            color="urban.200"
            _hover={{ bg: "rgba(0,191,255,0.1)" }}
          >
            Lista de trabajadores
          </Button>
          <Button
            size="sm"
            onClick={() => void cargar()}
            borderRadius="full"
            leftIcon={<FaSyncAlt />}
            bg="urban.500"
            color="urban.950"
            _hover={{ bg: "urban.400" }}
          >
            Refrescar
          </Button>
        </Flex>

        {cargando ? (
          <Flex justify="center" py={20}>
            <Spinner size="xl" color="urban.500" thickness="3px" />
          </Flex>
        ) : error || !perfil ? (
          <Alert status="error" borderRadius="2xl" bg="rgba(245,101,101,0.14)">
            <AlertIcon />
            <Text fontSize="sm">{error || "Perfil no encontrado."}</Text>
          </Alert>
        ) : (
          <VStack spacing={6} align="stretch">
            {/* Cabecera */}
            <Box
              bg="rgba(10,15,30,0.75)"
              borderRadius="2xl"
              p={5}
              border="1px solid rgba(0,191,255,0.22)"
            >
              <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
                <Box>
                  <Text fontSize="xs" color="urban.300" fontWeight="700" textTransform="uppercase">
                    Perfil del trabajador · Actualización automática cada 3 s
                  </Text>
                  <Heading fontFamily="heading" fontWeight="400" fontSize="3xl">
                    {perfil.trabajador.nombre}
                  </Heading>
                </Box>
                <Badge
                  colorScheme={tieneEnProceso ? "purple" : activos.length > 0 ? "orange" : "green"}
                  borderRadius="full"
                  px={3.5}
                  py={1}
                  fontSize="xs"
                >
                  {tieneEnProceso
                    ? "Atendiendo moto (En proceso)"
                    : activos.length > 0
                      ? `${activos.length} vehículo${activos.length === 1 ? "" : "s"} asignado${activos.length === 1 ? "" : "s"}`
                      : "Disponible"}
                </Badge>
              </Flex>
            </Box>

            {/* Aviso de red para escaneo desde celular */}
            {esLocalhost && activos.length > 0 && (
              <Alert
                status="info"
                borderRadius="2xl"
                bg="rgba(0,191,255,0.08)"
                border="1px solid rgba(0,191,255,0.28)"
                fontSize="xs"
              >
                <AlertIcon />
                <VStack align="start" spacing={1.5} w="100%">
                  <Text>
                    {urlTunnelPublica && baseUrl === urlTunnelPublica ? (
                      <>
                        Túnel Cloudflare activo: los QR apuntan a{" "}
                        <strong>{baseUrl}</strong> (accesible desde datos móviles y cualquier red).
                      </>
                    ) : (
                      <>
                        Los QR apuntan automáticamente a{" "}
                        <strong>{baseUrl || "tu IP local"}</strong>. Para que tu celular cargue el enlace:
                        debe estar en la misma red Wi-Fi (sin aislamiento) o conectado al hotspot, o usa{" "}
                        <code>pnpm tunnel</code> para generar un enlace público con Cloudflare.
                      </>
                    )}
                  </Text>
                  {perfil?.hostsLan && perfil.hostsLan.length > 1 && (
                    <HStack spacing={2} wrap="wrap">
                      {perfil.hostsLan.map((host) => {
                        const protocolo = typeof window !== "undefined" ? window.location.protocol || "http:" : "http:";
                        const puerto = typeof window !== "undefined" && window.location.port ? `:${window.location.port}` : "";
                        const url = `${protocolo}//${host.ip}${puerto}`;
                        return (
                          <Button
                            key={host.ip}
                            size="xs"
                            variant={baseUrl === url ? "solid" : "outline"}
                            colorScheme="cyan"
                            onClick={() => setBaseUrlPersonalizada(url)}
                          >
                            {host.nombre}: {host.ip}
                          </Button>
                        );
                      })}
                    </HStack>
                  )}
                </VStack>
              </Alert>
            )}

            {/* URL base editable */}
            {activos.length > 0 && (
              <HStack spacing={3} wrap="wrap" fontSize="xs" color="whiteAlpha.600">
                <Text flexShrink={0}>URL base de los QR:</Text>
                <Input
                  size="xs"
                  maxW="320px"
                  value={baseUrl}
                  onChange={(e) => setBaseUrlPersonalizada(e.target.value)}
                  bg="rgba(10,15,30,0.8)"
                  borderColor="rgba(120,166,255,0.3)"
                  borderRadius="lg"
                />
              </HStack>
            )}

            {/* Vehículos asignados con su QR */}
            <Box>
              <Heading size="md" mb={3}>
                Vehículos asignados ({activos.length})
              </Heading>

              {activos.length === 0 ? (
                <Box
                  bg="rgba(10,15,30,0.6)"
                  borderRadius="2xl"
                  p={8}
                  textAlign="center"
                  border="1px solid rgba(72,187,120,0.3)"
                >
                  <VStack spacing={2}>
                    <Box color="green.300" fontSize="3xl">
                      <FaCheckCircle />
                    </Box>
                    <Text fontWeight="600">No tienes vehículos asignados pendientes</Text>
                    <Text fontSize="sm" color="whiteAlpha.600">
                      Estás libre: cuando un cliente agende una nueva cita aparecerá aquí con su QR para empezar.
                    </Text>
                  </VStack>
                </Box>
              ) : (
                <VStack spacing={4} align="stretch">
                  {activos.map((item) => (
                    <TarjetaServicioQr
                      key={item.id}
                      servicio={item}
                      qrTokenIniciar={perfil.trabajador.qrTokenIniciar}
                      qrTokenFinalizar={perfil.trabajador.qrTokenFinalizar}
                      baseUrl={baseUrl}
                    />
                  ))}
                </VStack>
              )}
            </Box>

            {/* Completados hoy */}
            {completadosHoy.length > 0 && (
              <Box
                bg="rgba(10,15,30,0.55)"
                borderRadius="2xl"
                p={5}
                border="1px solid rgba(72,187,120,0.2)"
              >
                <Heading size="sm" mb={3} color="green.300">
                  Completados hoy ({completadosHoy.length})
                </Heading>
                <VStack align="stretch" spacing={2}>
                  {completadosHoy.map((item) => (
                    <Flex
                      key={item.id}
                      justify="space-between"
                      align="center"
                      wrap="wrap"
                      gap={2}
                      fontSize="sm"
                      py={1.5}
                      borderBottom="1px solid rgba(255,255,255,0.06)"
                    >
                      <HStack spacing={2}>
                        <Badge colorScheme="green" fontFamily="monospace">
                          {item.codigo}
                        </Badge>
                        <Text fontWeight="600">{item.placa}</Text>
                        <Text color="whiteAlpha.700">{item.servicio}</Text>
                      </HStack>
                      <Text fontSize="xs" color="whiteAlpha.500">
                        {item.completadaEn
                          ? `Completado ${formatearHoraIso(item.completadaEn)}`
                          : item.hora}
                      </Text>
                    </Flex>
                  ))}
                </VStack>
              </Box>
            )}
          </VStack>
        )}
      </Container>
    </Box>
  );
}
