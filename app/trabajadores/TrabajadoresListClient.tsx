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
  SimpleGrid,
  Spinner,
  Text,
  VStack,
} from "@chakra-ui/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  FaArrowRight,
  FaExternalLinkAlt,
  FaMotorcycle,
  FaSyncAlt,
  FaUserCog,
} from "react-icons/fa";
import type { ServicioResumenQR } from "@/src/lib/trabajadores-qr";

type TrabajadorPublico = {
  id: string;
  nombre: string;
  ocupado: boolean;
  enProceso: boolean;
  serviciosActivos: number;
  servicioActual: ServicioResumenQR | null;
};

export function TrabajadoresListClient() {
  const [trabajadores, setTrabajadores] = useState<TrabajadorPublico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    try {
      const respuesta = await fetch("/api/trabajadores", { cache: "no-store" });
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        setError(datos.error ?? "No se pudo cargar la lista de trabajadores.");
        return;
      }
      setTrabajadores(datos.trabajadores ?? []);
      setError("");
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
    const intervalo = setInterval(() => {
      void cargar();
    }, 15_000);
    return () => clearInterval(intervalo);
  }, [cargar]);

  return (
    <Box
      minH="100vh"
      bg="radial-gradient(1200px 700px at 30% -10%, #123052 0%, #070b18 55%)"
      color="white"
      py={{ base: 6, md: 10 }}
    >
      <Container maxW="container.lg">
        <Flex justify="space-between" align="center" wrap="wrap" gap={4} mb={8}>
          <Box>
            <HStack spacing={2} color="urban.400" fontSize="xs" fontWeight="700" textTransform="uppercase" mb={1}>
              <FaUserCog />
              <Text>Portal del taller · Sin login</Text>
            </HStack>
            <Heading fontFamily="heading" fontWeight="400" fontSize={{ base: "2xl", md: "4xl" }}>
              Trabajadores registrados
            </Heading>
            <Text color="whiteAlpha.600" fontSize="sm">
              Elige tu nombre para ver los vehículos asignados y escanear los QR de inicio o cierre.
            </Text>
          </Box>
          <HStack spacing={3}>
            <Button
              as="a"
              href="/"
              variant="outline"
              borderRadius="full"
              leftIcon={<FaExternalLinkAlt />}
              borderColor="urban.500"
              color="urban.100"
              _hover={{ bg: "rgba(0,191,255,0.1)" }}
            >
              Ir al sitio
            </Button>
            <Button
              onClick={() => void cargar()}
              borderRadius="full"
              leftIcon={<FaSyncAlt />}
              bg="urban.500"
              color="urban.950"
              _hover={{ bg: "urban.400" }}
            >
              Refrescar
            </Button>
          </HStack>
        </Flex>

        {error && (
          <Alert status="error" borderRadius="xl" bg="rgba(245,101,101,0.14)" mb={6}>
            <AlertIcon />
            <Text fontSize="sm">{error}</Text>
          </Alert>
        )}

        {cargando ? (
          <Flex justify="center" py={20}>
            <Spinner size="xl" color="urban.500" thickness="3px" />
          </Flex>
        ) : trabajadores.length === 0 ? (
          <Box
            bg="rgba(10,15,30,0.65)"
            borderRadius="2xl"
            p={10}
            textAlign="center"
            border="1px solid rgba(0,191,255,0.18)"
          >
            <Text fontSize="lg" color="whiteAlpha.800">
              No hay trabajadores activos registrados en el sistema.
            </Text>
            <Text fontSize="sm" color="whiteAlpha.500" mt={2}>
              El administrador debe registrar trabajadores desde el panel de administración.
            </Text>
          </Box>
        ) : (
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
            {trabajadores.map((trabajador) => (
              <Box
                key={trabajador.id}
                as={Link}
                href={`/trabajadores/${trabajador.id}`}
                display="block"
                bg="rgba(10,15,30,0.72)"
                border="1px solid"
                borderColor={
                  trabajador.enProceso
                    ? "rgba(159,122,234,0.45)"
                    : trabajador.ocupado
                      ? "rgba(237,137,54,0.4)"
                      : "rgba(0,191,255,0.2)"
                }
                borderRadius="2xl"
                p={5}
                transition="all 0.2s"
                _hover={{
                  transform: "translateY(-2px)",
                  borderColor: "urban.400",
                  bg: "rgba(15,24,48,0.85)",
                }}
              >
                <VStack align="stretch" spacing={3}>
                  <Flex justify="space-between" align="center" gap={3}>
                    <Heading size="md" fontWeight="600">
                      {trabajador.nombre}
                    </Heading>
                    <Badge
                      colorScheme={
                        trabajador.enProceso ? "purple" : trabajador.ocupado ? "orange" : "green"
                      }
                      borderRadius="full"
                      px={3}
                      py={0.5}
                    >
                      {trabajador.enProceso
                        ? "En proceso"
                        : trabajador.ocupado
                          ? `${trabajador.serviciosActivos} asignada${trabajador.serviciosActivos === 1 ? "" : "s"}`
                          : "Disponible"}
                    </Badge>
                  </Flex>

                  {trabajador.servicioActual ? (
                    <Box
                      bg="rgba(0,191,255,0.06)"
                      borderRadius="xl"
                      p={3}
                      border="1px solid rgba(0,191,255,0.14)"
                      fontSize="sm"
                    >
                      <HStack spacing={2} color="urban.300" fontSize="xs" fontWeight="700" mb={1}>
                        <FaMotorcycle />
                        <Text>Vehículo actual: {trabajador.servicioActual.placa}</Text>
                      </HStack>
                      <Text fontWeight="600" color="white">
                        {trabajador.servicioActual.marca} {trabajador.servicioActual.modelo} ·{" "}
                        {trabajador.servicioActual.servicio}
                      </Text>
                      <Text fontSize="xs" color="whiteAlpha.600" mt={0.5}>
                        Cita {trabajador.servicioActual.codigo} · {trabajador.servicioActual.hora}
                      </Text>
                    </Box>
                  ) : (
                    <Text fontSize="sm" color="whiteAlpha.600">
                      Sin vehículos asignados por ahora. Listo para recibir citas.
                    </Text>
                  )}

                  <HStack justify="flex-end" color="urban.300" fontSize="xs" fontWeight="600">
                    <Text>Entrar a mi perfil</Text>
                    <FaArrowRight />
                  </HStack>
                </VStack>
              </Box>
            ))}
          </SimpleGrid>
        )}
      </Container>
    </Box>
  );
}
