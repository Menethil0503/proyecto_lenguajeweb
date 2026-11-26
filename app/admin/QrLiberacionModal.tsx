"use client";

import {
  Alert,
  AlertIcon,
  Badge,
  Box,
  Button,
  Divider,
  Flex,
  HStack,
  Image,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  SimpleGrid,
  Spinner,
  Text,
  VStack,
  useToast,
} from "@chakra-ui/react";
import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";
import {
  FaCheckCircle,
  FaCopy,
  FaExternalLinkAlt,
  FaFlagCheckered,
  FaPlay,
  FaQrcode,
  FaSyncAlt,
} from "react-icons/fa";
import type { ServicioResumenQR } from "@/src/lib/trabajadores-qr";

export type TrabajadorQrInfo = {
  id: string;
  nombre: string;
  activo: boolean;
  qrToken: string;
  qrTokenIniciar: string;
  qrTokenFinalizar: string;
  ocupado: boolean;
  enProceso: boolean;
  serviciosActivos: number;
  servicioActual: ServicioResumenQR | null;
};

type QrLiberacionModalProps = {
  isOpen: boolean;
  onClose: () => void;
  trabajador: TrabajadorQrInfo | null;
  servicioObjetivo: ServicioResumenQR | null;
  completadoEnVivo: boolean;
  sugerenciaHostLan: string | null;
  urlTunnelPublica: string | null;
  onRefresh: () => Promise<void>;
  onRegenerarQr: (trabajadorId: string) => Promise<void>;
};

function formatearFecha(iso: string): string {
  return iso.split("-").reverse().join("/");
}

export function QrLiberacionModal({
  isOpen,
  onClose,
  trabajador,
  servicioObjetivo,
  completadoEnVivo,
  sugerenciaHostLan,
  urlTunnelPublica,
  onRefresh,
  onRegenerarQr,
}: QrLiberacionModalProps) {
  const toast = useToast();
  const [baseUrlPersonalizada, setBaseUrlPersonalizada] = useState<string | null>(null);
  const [qrIniciarUrlImg, setQrIniciarUrlImg] = useState("");
  const [qrFinalizarUrlImg, setQrFinalizarUrlImg] = useState("");
  const [regenerando, setRegenerando] = useState(false);

  const originActual = typeof window !== "undefined" ? window.location.origin : "";

  const esLocalhost = useMemo(() => {
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(originActual);
  }, [originActual]);

  const urlLanSugerida = useMemo(() => {
    if (!sugerenciaHostLan || typeof window === "undefined") return null;
    const protocolo = window.location.protocol || "http:";
    const puerto = window.location.port ? `:${window.location.port}` : "";
    return `${protocolo}//${sugerenciaHostLan}${puerto}`;
  }, [sugerenciaHostLan]);

  const baseUrl =
    baseUrlPersonalizada ??
    (esLocalhost ? (urlTunnelPublica || urlLanSugerida || originActual) : originActual);

  const queryReserva = servicioObjetivo
    ? `?reserva=${encodeURIComponent(servicioObjetivo.id)}`
    : "";

  const rutaIniciar = useMemo(() => {
    if (!trabajador) return "";
    return `/trabajadores/accion/${encodeURIComponent(trabajador.qrTokenIniciar)}${queryReserva}`;
  }, [trabajador, queryReserva]);

  const rutaFinalizar = useMemo(() => {
    if (!trabajador) return "";
    return `/trabajadores/accion/${encodeURIComponent(trabajador.qrTokenFinalizar)}${queryReserva}`;
  }, [trabajador, queryReserva]);

  const urlIniciar = useMemo(() => {
    if (!rutaIniciar) return "";
    const limpia = baseUrl.trim().replace(/\/+$/, "");
    return limpia ? `${limpia}${rutaIniciar}` : rutaIniciar;
  }, [baseUrl, rutaIniciar]);

  const urlFinalizar = useMemo(() => {
    if (!rutaFinalizar) return "";
    const limpia = baseUrl.trim().replace(/\/+$/, "");
    return limpia ? `${limpia}${rutaFinalizar}` : rutaFinalizar;
  }, [baseUrl, rutaFinalizar]);

  useEffect(() => {
    if (!isOpen || !urlIniciar || !urlFinalizar) return;
    let cancelado = false;

    void Promise.all([
      QRCode.toDataURL(urlIniciar, {
        width: 240,
        margin: 2,
        color: { dark: "#070b18", light: "#ffffff" },
      }),
      QRCode.toDataURL(urlFinalizar, {
        width: 240,
        margin: 2,
        color: { dark: "#070b18", light: "#ffffff" },
      }),
    ]).then(([imgInicio, imgFin]) => {
      if (!cancelado) {
        setQrIniciarUrlImg(imgInicio);
        setQrFinalizarUrlImg(imgFin);
      }
    });

    return () => {
      cancelado = true;
    };
  }, [isOpen, urlIniciar, urlFinalizar]);

  // Refresca en vivo cada 3 s mientras haya un servicio pendiente o en proceso.
  useEffect(() => {
    if (!isOpen || !trabajador || completadoEnVivo) return;
    const esperandoCambio = Boolean(servicioObjetivo || trabajador.ocupado);
    if (!esperandoCambio) return;

    const intervalo = setInterval(() => {
      void onRefresh();
    }, 3000);

    return () => clearInterval(intervalo);
  }, [isOpen, trabajador, servicioObjetivo, completadoEnVivo, onRefresh]);

  const copiarTexto = async (texto: string, titulo: string) => {
    if (!texto) return;
    try {
      await navigator.clipboard.writeText(texto);
      toast({ title: titulo, status: "success", duration: 2000, isClosable: true });
    } catch {
      toast({
        title: "No se pudo copiar",
        description: "Cópialo manualmente.",
        status: "warning",
        duration: 3000,
        isClosable: true,
      });
    }
  };

  const manejarRegenerar = async () => {
    if (!trabajador) return;
    setRegenerando(true);
    try {
      await onRegenerarQr(trabajador.id);
    } finally {
      setRegenerando(false);
    }
  };

  const yaIniciado = servicioObjetivo?.estado === "en_proceso" || completadoEnVivo;

  return (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size="3xl" scrollBehavior="inside">
      <ModalOverlay bg="blackAlpha.800" backdropFilter="blur(8px)" />
      <ModalContent
        bg="urban.900"
        border="1px solid rgba(0, 191, 255, 0.3)"
        borderRadius="2xl"
        color="white"
        mx={4}
      >
        <ModalHeader pb={2}>
          <HStack spacing={2} color="urban.400">
            <FaQrcode />
            <Text>Códigos QR del trabajador · {trabajador?.nombre ?? ""}</Text>
          </HStack>
        </ModalHeader>
        <ModalCloseButton color="urban.100" />

        <ModalBody pb={6}>
          {trabajador && (
            <VStack spacing={4} align="stretch">
              {completadoEnVivo ? (
                <Alert
                  status="success"
                  borderRadius="xl"
                  bg="rgba(72,187,120,0.16)"
                  border="1px solid rgba(72,187,120,0.45)"
                >
                  <AlertIcon />
                  <Box fontSize="sm">
                    <Text fontWeight="700">¡Servicio completado por QR!</Text>
                    <Text color="whiteAlpha.800">
                      {trabajador.nombre} fue liberado y ya puede recibir nuevas citas.
                    </Text>
                  </Box>
                </Alert>
              ) : servicioObjetivo ? (
                <Box
                  bg="rgba(0,191,255,0.06)"
                  border="1px solid rgba(0,191,255,0.22)"
                  borderRadius="xl"
                  p={3.5}
                  fontSize="sm"
                >
                  <Flex justify="space-between" align="center" mb={1.5} gap={2} wrap="wrap">
                    <Text fontSize="xs" fontWeight="700" color="urban.300" textTransform="uppercase">
                      Cita asignada
                    </Text>
                    <HStack>
                      <Badge colorScheme="cyan" fontFamily="monospace">
                        {servicioObjetivo.codigo}
                      </Badge>
                      <Badge colorScheme={servicioObjetivo.estado === "en_proceso" ? "purple" : "blue"}>
                        {servicioObjetivo.estado === "en_proceso" ? "En proceso" : "Por iniciar"}
                      </Badge>
                    </HStack>
                  </Flex>
                  <Text fontWeight="600">
                    {servicioObjetivo.servicio} · {servicioObjetivo.placa} ({servicioObjetivo.marca}{" "}
                    {servicioObjetivo.modelo})
                  </Text>
                  <Text fontSize="xs" color="whiteAlpha.700" mt={1}>
                    Cliente: {servicioObjetivo.cliente} · {formatearFecha(servicioObjetivo.fecha)}{" "}
                    {servicioObjetivo.hora}
                  </Text>
                </Box>
              ) : (
                <Alert
                  status="info"
                  borderRadius="xl"
                  bg="rgba(0,191,255,0.08)"
                  border="1px solid rgba(0,191,255,0.2)"
                >
                  <AlertIcon />
                  <Text fontSize="sm">
                    {trabajador.nombre} está libre. Estos dos QR corresponden a su perfil para iniciar y finalizar los vehículos que se le asignen.
                  </Text>
                </Alert>
              )}

              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                {/* QR 1: EMPEZAR */}
                <Box
                  bg="rgba(128,90,213,0.08)"
                  border="1px solid"
                  borderColor={
                    !yaIniciado && servicioObjetivo
                      ? "rgba(159,122,234,0.65)"
                      : "rgba(159,122,234,0.25)"
                  }
                  borderRadius="2xl"
                  p={4}
                >
                  <VStack spacing={3}>
                    <Flex w="100%" justify="space-between" align="center">
                      <HStack color="purple.300" fontWeight="700" fontSize="sm">
                        <FaPlay />
                        <Text>1. QR para EMPEZAR</Text>
                      </HStack>
                      {yaIniciado && (
                        <Badge colorScheme="green" borderRadius="full">
                          Ya iniciado
                        </Badge>
                      )}
                    </Flex>
                    <Box bg="white" p={3} borderRadius="xl" boxShadow="0 8px 24px rgba(0,0,0,0.35)">
                      {qrIniciarUrlImg ? (
                        <Image
                          src={qrIniciarUrlImg}
                          alt={`QR para iniciar servicio de ${trabajador.nombre}`}
                          w="190px"
                          h="190px"
                        />
                      ) : (
                        <Flex w="190px" h="190px" align="center" justify="center">
                          <Spinner color="urban.900" />
                        </Flex>
                      )}
                    </Box>
                    <Text fontSize="xs" color="whiteAlpha.700" textAlign="center">
                      El trabajador lo escanea al recibir la moto para pasar el servicio a{" "}
                      <strong>En proceso</strong>.
                    </Text>
                    <HStack spacing={2} wrap="wrap" justify="center">
                      <Button
                        size="xs"
                        variant="outline"
                        colorScheme="purple"
                        leftIcon={<FaCopy />}
                        onClick={() => void copiarTexto(urlIniciar, "Enlace QR de inicio copiado")}
                      >
                        Copiar enlace
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        color="purple.200"
                        onClick={() =>
                          void copiarTexto(trabajador.qrTokenIniciar, "Token de inicio copiado")
                        }
                      >
                        Copiar token
                      </Button>
                    </HStack>
                  </VStack>
                </Box>

                {/* QR 2: ACABAR Y LIBERAR */}
                <Box
                  bg="rgba(72,187,120,0.08)"
                  border="1px solid"
                  borderColor={
                    servicioObjetivo?.estado === "en_proceso"
                      ? "rgba(72,187,120,0.7)"
                      : "rgba(72,187,120,0.25)"
                  }
                  borderRadius="2xl"
                  p={4}
                >
                  <VStack spacing={3}>
                    <Flex w="100%" justify="space-between" align="center">
                      <HStack color="green.300" fontWeight="700" fontSize="sm">
                        <FaFlagCheckered />
                        <Text>2. QR para ACABAR</Text>
                      </HStack>
                      {completadoEnVivo && (
                        <Badge colorScheme="green" borderRadius="full">
                          Completado
                        </Badge>
                      )}
                    </Flex>
                    <Box bg="white" p={3} borderRadius="xl" boxShadow="0 8px 24px rgba(0,0,0,0.35)">
                      {qrFinalizarUrlImg ? (
                        <Image
                          src={qrFinalizarUrlImg}
                          alt={`QR para finalizar servicio de ${trabajador.nombre}`}
                          w="190px"
                          h="190px"
                        />
                      ) : (
                        <Flex w="190px" h="190px" align="center" justify="center">
                          <Spinner color="urban.900" />
                        </Flex>
                      )}
                    </Box>
                    <Text fontSize="xs" color="whiteAlpha.700" textAlign="center">
                      El trabajador lo escanea al terminar para marcar <strong>Completada</strong> y
                      quedar libre.
                    </Text>
                    <HStack spacing={2} wrap="wrap" justify="center">
                      <Button
                        size="xs"
                        variant="outline"
                        colorScheme="green"
                        leftIcon={<FaCopy />}
                        onClick={() => void copiarTexto(urlFinalizar, "Enlace QR de cierre copiado")}
                      >
                        Copiar enlace
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        color="green.200"
                        onClick={() =>
                          void copiarTexto(trabajador.qrTokenFinalizar, "Token de cierre copiado")
                        }
                      >
                        Copiar token
                      </Button>
                    </HStack>
                  </VStack>
                </Box>
              </SimpleGrid>

              {esLocalhost && (urlTunnelPublica || urlLanSugerida) && (
                <Alert
                  status="info"
                  borderRadius="xl"
                  bg="rgba(0,191,255,0.08)"
                  border="1px solid rgba(0,191,255,0.28)"
                  fontSize="xs"
                >
                  <AlertIcon />
                  <VStack align="start" spacing={1.5} w="100%">
                    <Text>
                      {urlTunnelPublica && baseUrl === urlTunnelPublica ? (
                        <>
                          Túnel Cloudflare activo: los QR apuntan automáticamente a{" "}
                          <strong>{baseUrl}</strong> (accesible desde datos móviles y cualquier Wi-Fi).
                        </>
                      ) : (
                        <>
                          Los QR apuntan automáticamente a <strong>{baseUrl}</strong>. Para datos móviles o redes universitarias, ejecuta <code>pnpm tunnel</code> para exponerlo por Cloudflare.
                        </>
                      )}
                    </Text>
                  </VStack>
                </Alert>
              )}

              <Divider borderColor="rgba(0,191,255,0.15)" />

              <Box>
                <Text fontSize="xs" color="whiteAlpha.600" mb={1}>
                  URL base de los QR (editable si accedes desde otra IP o túnel público)
                </Text>
                <Input
                  size="sm"
                  value={baseUrl}
                  onChange={(evento) => setBaseUrlPersonalizada(evento.target.value)}
                  bg="rgba(10,15,30,0.8)"
                  borderColor="rgba(120,166,255,0.3)"
                  borderRadius="xl"
                />
              </Box>

              <HStack spacing={2} wrap="wrap">
                <Button
                  as="a"
                  href={`/trabajadores/${trabajador.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  size="sm"
                  variant="outline"
                  borderColor="urban.500"
                  color="urban.100"
                  leftIcon={<FaExternalLinkAlt />}
                >
                  Abrir perfil del trabajador
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  color="whiteAlpha.700"
                  leftIcon={<FaSyncAlt />}
                  isLoading={regenerando}
                  onClick={() => void manejarRegenerar()}
                >
                  Regenerar ambos QRs
                </Button>
              </HStack>

              {completadoEnVivo && (
                <HStack justify="center" color="green.300" fontSize="xs">
                  <FaCheckCircle />
                  <Text>Panel sincronizado automáticamente.</Text>
                </HStack>
              )}
            </VStack>
          )}
        </ModalBody>

        <ModalFooter borderTop="1px solid rgba(0,191,255,0.1)">
          <Button onClick={onClose} borderRadius="full" bg="urban.500" color="urban.950" _hover={{ bg: "urban.400" }}>
            Cerrar
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
