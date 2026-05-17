/** Yerel önizleme için oluşturulan blob: URL’lerini güvenle serbest bırakır */
export function revokePetBlobUrl(url: string | null | undefined): void {
  if (url?.startsWith("blob:")) {
    URL.revokeObjectURL(url);
  }
}
