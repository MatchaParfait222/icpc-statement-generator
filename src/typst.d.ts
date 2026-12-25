declare module "*.typ?raw" {
  const src: string;
  export default src;
}

declare module "pdfjs-dist/legacy/build/pdf.min.mjs" {
  export * from "pdfjs-dist";
}
