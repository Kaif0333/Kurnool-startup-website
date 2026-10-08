import Image from "next/image";

export function PhotoMosaic({ images, title }: { images: readonly string[]; title: string }) {
  return <section className="photo-mosaic" aria-label={`${title} photo gallery`}><div className="photo-mosaic-main"><Image src={images[0]} alt={`${title} gallery image 1`} fill sizes="(max-width: 900px) 100vw, 62vw" /></div>{images.slice(1, 3).map((image, index) => <div className="photo-mosaic-small" key={image}><Image src={image} alt={`${title} gallery image ${index + 2}`} fill sizes="(max-width: 900px) 50vw, 30vw" /></div>)}</section>;
}
