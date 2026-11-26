"use client";

import {
  Badge,
  Box,
  Button,
  Divider,
  Flex,
  Heading,
  HStack,
  Image,
  Spinner,
  Text,
  VStack,
  useToast,
} from "@chakra-ui/react";
import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";
import {
  FaCopy,
  FaExternalLinkAlt,
  FaFlagCheckered,
  FaMotorcycle,
  FaPlay,
} from "react-icons/fa";
import { ETIQUETAS_ESTADO, type EstadoReserva } from "@/src/lib/reservas";
import type { ServicioResumenQR } from "@/src/lib/trabajadores-qr";

const COLOR_ESTADO: Record<EstadoReserva, string> = {
  pendiente: "yellow",
  confirmada: "blue",
  en_proceso: "purple",
  completada: "green",
  cancelada: "red",
};

function formatearFecha(iso: string): string {
  return iso.split("-").reverse().join("/");
}

function formatearHoraIso(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function TarjetaServicioQr({
  servicio,
  qrTokenIniciar,
  qrTokenFinalizar,
  baseUrl,
}: {
  servicio: ServicioResumenQR;
  qrTokenIniciar: string;
  qrTokenFinalizar: string;
  baseUrl: string;
}) {
  const toast = useToast();
  const [qrImgUrl, setQrImgUrl] = useState("");

  const enProceso = servicio.estado === "en_proceso";
  const tokenActivo = enProceso ? qrTokenFinalizar : qrTokenIniciar;

  const rutaRelativa = useMemo(
    () =>
      `/trabajadores/accion/${encodeURIComponent(tokenActivo)}?reserva=${encodeURIComponent(servicio.id)}`,
    [tokenActivo, servicio.id],
  );

  const urlQr = useMemo(() => {
    const limpia = baseUrl.trim().replace(/\/+$/, "");
    return limpia ? `${limpia}${rutaRelativa}` : rutaRelativa;
  }, [baseUrl, rutaRelativa]);

  useEffect(() => {
    let cancelado = false;
    void QRCode.toDataURL(urlQr, {
      width: 240,
      margin: 2,
      color: { dark: "#070b18", light: "#ffffff" },
    }).then((data) => {
      if (!cancelado) setQrImgUrl(data);
    });
    return () => {
      cancelado = true;
    };
  }, [urlQr]);

  const copiarEnlace = async () => {
    try {
      await navigator.clipboard.writeText(urlQr);
      toast({ title: "Enlace del QR copiado", status: "success", duration: 2000, isClosable: true });
    } catch {
      toast({ title: "No se pudo copiar el enlace", status: "warning", duration: 2500, isClosable: true });
    }
  };

  return (
    <Box
      bg="rgba(10,15,30,0.8)"
      borderRadius="2xl"
      p={{ base: 4, md: 6 }}
      border="1px solid"
      borderColor={enProceso ? "rgba(72,187,120,0.45)" : "rgba(159,122,234,0.45)"}
    >
      <Flex
        direction={{ base: "column", md: "row" }}
        justify="space-between"
        align={{ base: "stretch", md: "center" }}
        gap={6}
      >
        {/* Datos del vehículo asignado */}
        <VStack align="stretch" spacing={3} flex="1">
          <Flex justify="space-between" align="start" wrap="wrap" gap={2}>
            <Box>
              <HStack spacing={2} mb={1}>
                <Box color="urban.400">
                  <FaMotorcycle />
                </Box>
                <Heading size="md" letterSpacing="0.06em">
                  {servicio.placa}
                </Heading>
                <Badge colorScheme="cyan" fontFamily="monospace">
                  {servicio.codigo}
                </Badge>
              </HStack>
              <Text fontWeight="600" fontSize="lg">
                {servicio.marca} {servicio.modelo}
              </Text>
              <Text color="urban.200" fontWeight="600" fontSize="sm">
                {servicio.servicio}
              </Text>
            </Box>
            <Badge colorScheme={COLOR_ESTADO[servicio.estado]} borderRadius="full" px={3} py={1}>
              {ETIQUETAS_ESTADO[servicio.estado]}
            </Badge>
          </Flex>

          <Divider borderColor="rgba(0,191,255,0.12)" />

          <VStack align="stretch" spacing={1} fontSize="sm" color="whiteAlpha.800">
            <Text>
              <strong>Cliente:</strong> {servicio.cliente}
            </Text>
            <Text>
              <strong>Cita:</strong> {formatearFecha(servicio.fecha)} · {servicio.hora}
            </Text>
            {servicio.observaciones && (
              <Text fontSize="xs" color="whiteAlpha.700">
                <strong>Observaciones:</strong> {servicio.observaciones}
              </Text>
            )}
            {enProceso && servicio.iniciadaEn && (
              <Text fontSize="xs" color="purple.200">
                Iniciado a las {formatearHoraIso(servicio.iniciadaEn)}
              </Text>
            )}
          </VStack>
        </VStack>

        {/* QR a escanear con el celular */}
        <VStack
          spacing={3}
          p={4}
          borderRadius="2xl"
          bg={enProceso ? "rgba(72,187,120,0.08)" : "rgba(128,90,213,0.09)"}
          border="1px solid"
          borderColor={enProceso ? "rgba(72,187,120,0.35)" : "rgba(159,122,234,0.35)"}
          minW={{ md: "260px" }}
          align="center"
        >
          <HStack
            spacing={2}
            color={enProceso ? "green.300" : "purple.300"}
            fontWeight="700"
            fontSize="sm"
          >
            {enProceso ? <FaFlagCheckered /> : <FaPlay />}
            <Text>
              {enProceso ? "QR para ACABAR y liberarme" : "QR para EMPEZAR servicio"}
            </Text>
          </HStack>

          <Box bg="white" p={3} borderRadius="xl" boxShadow="0 10px 26px rgba(0,0,0,0.45)">
            {qrImgUrl ? (
              <Image
                src={qrImgUrl}
                alt={
                  enProceso
                    ? `QR para finalizar ${servicio.placa}`
                    : `QR para iniciar ${servicio.placa}`
                }
                w="200px"
                h="200px"
              />
            ) : (
              <Flex w="200px" h="200px" align="center" justify="center">
                <Spinner color="urban.900" />
              </Flex>
            )}
          </Box>

          <Text fontSize="xs" color="whiteAlpha.700" textAlign="center" maxW="230px">
            {enProceso
              ? "Escanea este QR con tu celular al terminar para marcar Completada y quedar libre."
              : "Escanea este QR con tu celular para marcar el servicio como En proceso."}
          </Text>

          <HStack spacing={2}>
            <Button
              size="xs"
              variant="outline"
              borderColor="urban.500"
              color="urban.100"
              leftIcon={<FaCopy />}
              onClick={() => void copiarEnlace()}
            >
              Copiar enlace
            </Button>
            <Button
              as="a"
              href={rutaRelativa}
              target="_blank"
              rel="noopener noreferrer"
              size="xs"
              variant="outline"
              colorScheme={enProceso ? "green" : "purple"}
              leftIcon={<FaExternalLinkAlt />}
            >
              Abrir
            </Button>
          </HStack>
        </VStack>
      </Flex>
    </Box>
  );
}
