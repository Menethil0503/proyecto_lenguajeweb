"use client";

import {
  Alert,
  AlertIcon,
  Badge,
  Box,
  Button,
  Container,
  Divider,
  Flex,
  Heading,
  HStack,
  Spinner,
  Text,
  VStack,
} from "@chakra-ui/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  FaCheckCircle,
  FaFlagCheckered,
  FaMotorcycle,
  FaPlay,
  FaQrcode,
  FaSyncAlt,
} from "react-icons/fa";
import { ETIQUETAS_ESTADO, type EstadoReserva } from "@/src/lib/reservas";
import type { ServicioResumenQR } from "@/src/lib/trabajadores-qr";

type EstadoAccionQr = {
  accion: "iniciar" | "finalizar";
  trabajador: {
    id: string;
    nombre: string;
    activo: boolean;
  };
  servicioObjetivo: ServicioResumenQR | null;
  serviciosActivos: number;
};

type ResultadoAccionQr = {
  accion: "iniciar" | "finalizar";
  yaAplicado: boolean;
  mensaje: string;
  trabajador: {
    id: string;
    nombre: string;
    activo: boolean;
  };
  reserva: ServicioResumenQR | null;
};

function formatearFecha(iso: string): string {
  return iso.split("-").reverse().join("/");
}

export function AccionQrClient({
  token,
  reservaId,
}: {
  token: string;
  reservaId: string | null;
}) {
  const [estado, setEstado] = useState<EstadoAccionQr | null>(null);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const [resultado, setResultado] = useState<ResultadoAccionQr | null>(null);

  const cargar = useCallback(async () => {
    try {
      const query = reservaId ? `?reserva=${encodeURIComponent(reservaId)}` : "";
      const respuesta = await fetch(
        `/api/trabajadores/accion/${encodeURIComponent(token)}${query}`,
        { cache: "no-store" },
      );
      const datos = await respuesta.json();

      if (!respuesta.ok) {
        setError(datos.error ?? "No se pudo validar el código QR.");
        setEstado(null);
        return;
      }

      setEstado(datos as EstadoAccionQr);
      setError("");
    } catch {
      setError("No se pudo conectar con el servidor. Verifica tu conexión.");
    } finally {
      setCargando(false);
    }
  }, [token, reservaId]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const confirmarAccion = async () => {
    setProcesando(true);
    setError("");
    try {
      const respuesta = await fetch(`/api/trabajadores/accion/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          estado?.servicioObjetivo ? { reservaId: estado.servicioObjetivo.id } : {},
        ),
      });
      const datos = await respuesta.json();

      if (!respuesta.ok) {
        setError(datos.error ?? "No se pudo aplicar la acción.");
        return;
      }

      setResultado(datos as ResultadoAccionQr);
    } catch {
      setError("Error de conexión al confirmar el código QR.");
    } finally {
      setProcesando(false);
    }
  };

  const esIniciar = (resultado?.accion ?? estado?.accion) === "iniciar";
  const servicio = estado?.servicioObjetivo ?? null;

  const requiereInicioPrevio =
    estado?.accion === "finalizar" &&
    servicio !== null &&
    (servicio.estado === "pendiente" || servicio.estado === "confirmada");

  const yaCompletado =
    estado?.accion === "finalizar" && servicio?.estado === "completada";

  const yaEnProcesoAlIniciar =
    estado?.accion === "iniciar" && servicio?.estado === "en_proceso";

  return (
    <Box
      minH="100vh"
      bg="radial-gradient(1200px 700px at 30% -10%, #123052 0%, #070b18 55%)"
      color="white"
      py={8}
      px={4}
      display="flex"
      alignItems="center"
    >
      <Container maxW="460px" px={0}>
        <VStack spacing={6} align="stretch">
          <VStack spacing={2}>
            <Box
              w="58px"
              h="58px"
              borderRadius="2xl"
              display="grid"
              placeItems="center"
              bg={esIniciar ? "rgba(159,122,234,0.16)" : "rgba(72,187,120,0.16)"}
              border="1px solid"
              borderColor={esIniciar ? "rgba(159,122,234,0.45)" : "rgba(72,187,120,0.45)"}
              color={esIniciar ? "purple.300" : "green.300"}
              fontSize="24px"
            >
              <FaQrcode />
            </Box>
            <Heading fontFamily="heading" fontWeight="400" fontSize="2xl" textAlign="center">
              Urban Moto Gleam
            </Heading>
            <Text color="whiteAlpha.600" fontSize="sm" textAlign="center">
              {esIniciar
                ? "Confirmación de inicio de servicio"
                : "Confirmación de cierre y liberación"}
            </Text>
          </VStack>

          {cargando ? (
            <Flex justify="center" py={14}>
              <Spinner size="xl" color="urban.500" thickness="3px" />
            </Flex>
          ) : error ? (
            <VStack spacing={4} align="stretch">
              <Alert
                status="error"
                borderRadius="2xl"
                bg="rgba(245,101,101,0.14)"
                border="1px solid rgba(245,101,101,0.4)"
              >
                <AlertIcon />
                <Text fontSize="sm">{error}</Text>
              </Alert>
              {estado?.trabajador && (
                <Button
                  as={Link}
                  href={`/trabajadores/${estado.trabajador.id}`}
                  variant="outline"
                  borderRadius="full"
                  borderColor="urban.500"
                  color="urban.100"
                >
                  Ir al perfil de {estado.trabajador.nombre}
                </Button>
              )}
            </VStack>
          ) : resultado ? (
            <Box
              bg="rgba(10,15,30,0.82)"
              border="1px solid"
              borderColor={esIniciar ? "rgba(159,122,234,0.5)" : "rgba(72,187,120,0.5)"}
              borderRadius="2xl"
              p={6}
            >
              <VStack spacing={5} align="stretch">
                <VStack spacing={2}>
                  <Box color={esIniciar ? "purple.300" : "green.300"} fontSize="4xl">
                    <FaCheckCircle />
                  </Box>
                  <Heading size="md" textAlign="center">
                    {esIniciar ? "¡Servicio iniciado!" : "¡Servicio completado!"}
                  </Heading>
                  <Text fontSize="sm" color="whiteAlpha.700" textAlign="center">
                    {resultado.mensaje}
                  </Text>
                  <Badge
                    colorScheme={esIniciar ? "purple" : "green"}
                    borderRadius="full"
                    px={3}
                    py={1}
                  >
                    {resultado.trabajador.nombre} ·{" "}
                    {esIniciar ? "En proceso" : "Trabajador liberado"}
                  </Badge>
                </VStack>

                {resultado.reserva && (
                  <Box
                    bg="rgba(255,255,255,0.04)"
                    borderRadius="xl"
                    p={4}
                    border="1px solid rgba(0,191,255,0.15)"
                  >
                    <VStack align="stretch" spacing={2} fontSize="sm">
                      <HStack justify="space-between">
                        <Text color="whiteAlpha.600">Código</Text>
                        <Text fontFamily="monospace" fontWeight="700">
                          {resultado.reserva.codigo}
                        </Text>
                      </HStack>
                      <HStack justify="space-between">
                        <Text color="whiteAlpha.600">Moto</Text>
                        <Text fontWeight="600">
                          {resultado.reserva.marca} {resultado.reserva.modelo} ·{" "}
                          {resultado.reserva.placa}
                        </Text>
                      </HStack>
                      <HStack justify="space-between">
                        <Text color="whiteAlpha.600">Servicio</Text>
                        <Text textAlign="right">{resultado.reserva.servicio}</Text>
                      </HStack>
                      <HStack justify="space-between">
                        <Text color="whiteAlpha.600">Cliente</Text>
                        <Text>{resultado.reserva.cliente}</Text>
                      </HStack>
                    </VStack>
                  </Box>
                )}

                <Button
                  as={Link}
                  href={`/trabajadores/${resultado.trabajador.id}`}
                  variant="outline"
                  borderRadius="full"
                  borderColor="urban.500"
                  color="urban.100"
                >
                  Volver a mi perfil
                </Button>
              </VStack>
            </Box>
          ) : estado ? (
            <Box
              bg="rgba(10,15,30,0.82)"
              border="1px solid rgba(0,191,255,0.25)"
              borderRadius="2xl"
              p={6}
            >
              <VStack spacing={5} align="stretch">
                <Flex justify="space-between" align="center" gap={3}>
                  <Box>
                    <Text fontSize="xs" color="urban.300" textTransform="uppercase">
                      Trabajador
                    </Text>
                    <Heading size="md">{estado.trabajador.nombre}</Heading>
                  </Box>
                  <Badge
                    colorScheme={esIniciar ? "purple" : "green"}
                    borderRadius="full"
                    px={3}
                    py={1}
                  >
                    {esIniciar ? "QR de inicio" : "QR de cierre"}
                  </Badge>
                </Flex>

                <Divider borderColor="rgba(0,191,255,0.15)" />

                {servicio ? (
                  <>
                    <Box
                      bg="rgba(0,191,255,0.06)"
                      borderRadius="xl"
                      p={4}
                      border="1px solid rgba(0,191,255,0.2)"
                    >
                      <HStack
                        spacing={2}
                        mb={3}
                        color="urban.300"
                        fontSize="xs"
                        fontWeight="700"
                        textTransform="uppercase"
                      >
                        <FaMotorcycle />
                        <Text>Vehículo asignado</Text>
                      </HStack>
                      <VStack align="stretch" spacing={2} fontSize="sm">
                        <HStack justify="space-between">
                          <Text color="whiteAlpha.600">Código</Text>
                          <Badge colorScheme="cyan" fontFamily="monospace">
                            {servicio.codigo}
                          </Badge>
                        </HStack>
                        <HStack justify="space-between">
                          <Text color="whiteAlpha.600">Placa</Text>
                          <Text fontWeight="700" letterSpacing="0.06em">
                            {servicio.placa}
                          </Text>
                        </HStack>
                        <HStack justify="space-between">
                          <Text color="whiteAlpha.600">Moto</Text>
                          <Text>
                            {servicio.marca} {servicio.modelo}
                          </Text>
                        </HStack>
                        <HStack justify="space-between" align="start">
                          <Text color="whiteAlpha.600">Servicio</Text>
                          <Text textAlign="right" fontWeight="600">
                            {servicio.servicio}
                          </Text>
                        </HStack>
                        <HStack justify="space-between">
                          <Text color="whiteAlpha.600">Cita</Text>
                          <Text>
                            {formatearFecha(servicio.fecha)} · {servicio.hora}
                          </Text>
                        </HStack>
                        <HStack justify="space-between">
                          <Text color="whiteAlpha.600">Cliente</Text>
                          <Text>{servicio.cliente}</Text>
                        </HStack>
                        <HStack justify="space-between">
                          <Text color="whiteAlpha.600">Estado actual</Text>
                          <Text>
                            {ETIQUETAS_ESTADO[servicio.estado as EstadoReserva] ?? servicio.estado}
                          </Text>
                        </HStack>
                      </VStack>
                    </Box>

                    {requiereInicioPrevio ? (
                      <Alert
                        status="warning"
                        borderRadius="xl"
                        bg="rgba(237,137,54,0.14)"
                        border="1px solid rgba(237,137,54,0.4)"
                      >
                        <AlertIcon />
                        <Text fontSize="sm">
                          Este vehículo aún está pendiente. Primero escanea el QR de{" "}
                          <strong>EMPEZAR</strong> en tu perfil para pasar el pedido a{" "}
                          <strong>En proceso</strong>.
                        </Text>
                      </Alert>
                    ) : yaCompletado ? (
                      <Alert
                        status="success"
                        borderRadius="xl"
                        bg="rgba(72,187,120,0.14)"
                      >
                        <AlertIcon />
                        <Text fontSize="sm">
                          Este servicio ya fue completado y ya estás liberado.
                        </Text>
                      </Alert>
                    ) : yaEnProcesoAlIniciar ? (
                      <Alert
                        status="info"
                        borderRadius="xl"
                        bg="rgba(159,122,234,0.14)"
                      >
                        <AlertIcon />
                        <Text fontSize="sm">
                          Este servicio ya está <strong>En proceso</strong>. Cuando termines, escanea el QR de finalizar en tu perfil.
                        </Text>
                      </Alert>
                    ) : (
                      <Button
                        size="lg"
                        colorScheme={esIniciar ? "purple" : "green"}
                        borderRadius="full"
                        leftIcon={esIniciar ? <FaPlay /> : <FaFlagCheckered />}
                        isLoading={procesando}
                        loadingText={esIniciar ? "Iniciando..." : "Finalizando..."}
                        onClick={() => void confirmarAccion()}
                      >
                        {esIniciar ? "Iniciar servicio ahora" : "Finalizar servicio y liberarme"}
                      </Button>
                    )}
                  </>
                ) : (
                  <VStack spacing={4} py={3}>
                    <Box color="green.300" fontSize="3xl">
                      <FaCheckCircle />
                    </Box>
                    <Text fontWeight="600" textAlign="center">
                      No tienes servicios pendientes para esta acción
                    </Text>
                    <Button
                      size="sm"
                      variant="outline"
                      borderRadius="full"
                      leftIcon={<FaSyncAlt />}
                      onClick={() => void cargar()}
                    >
                      Actualizar
                    </Button>
                  </VStack>
                )}

                <Button
                  as={Link}
                  href={`/trabajadores/${estado.trabajador.id}`}
                  variant="ghost"
                  size="sm"
                  color="whiteAlpha.700"
                >
                  Ir a mi perfil
                </Button>
              </VStack>
            </Box>
          ) : null}
        </VStack>
      </Container>
    </Box>
  );
}
