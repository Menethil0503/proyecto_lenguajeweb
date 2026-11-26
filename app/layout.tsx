import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Urban Moto Gleam | Lavadero Premium de Motos en Bogotá",
  description:
    "Lavado ecológico, detallado y mantenimiento premium para motos en Bogotá. Brillo urbano con estilo y sostenibilidad.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const limpiarAtributosExtension = `(function(){try{var attrs=["bis_skin_checked","bis_register"];var lim=0;var max=500;function limpiarNodo(n){if(!n||n.nodeType!==1||lim>=max)return;for(var i=0;i<attrs.length;i++){if(n.hasAttribute(attrs[i])){n.removeAttribute(attrs[i]);lim++;}}}function limpiarTodo(raiz){if(!raiz||lim>=max)return;limpiarNodo(raiz);if(!raiz.querySelectorAll)return;var nodos=raiz.querySelectorAll("[bis_skin_checked],[bis_register]");for(var i=0;i<nodos.length&&lim<max;i++){limpiarNodo(nodos[i]);}}limpiarTodo(document.documentElement);if(typeof MutationObserver!=="undefined"){var obs=new MutationObserver(function(muts){for(var i=0;i<muts.length&&lim<max;i++){var m=muts[i];if(m.type==="attributes"){limpiarNodo(m.target);}else if(m.type==="childList"){for(var j=0;j<m.addedNodes.length&&lim<max;j++){limpiarTodo(m.addedNodes[j]);}}}if(lim>=max)obs.disconnect();});obs.observe(document.documentElement,{attributes:true,attributeFilter:attrs,childList:true,subtree:true});window.addEventListener("DOMContentLoaded",function(){limpiarTodo(document.documentElement);},{once:true});window.addEventListener("load",function(){limpiarTodo(document.documentElement);setTimeout(function(){obs.disconnect();},1500);},{once:true});}}catch(e){}})();`;

  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script
          id="clean-extension-attrs"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: limpiarAtributosExtension }}
        />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
