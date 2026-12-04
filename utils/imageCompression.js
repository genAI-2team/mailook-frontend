import imageCompression from "browser-image-compression";

export async function compressImage(file) {

    const options = {
        maxSizeMB: 0.48828125,
        maxWidthOrHeight: 1024,
        initialQuality: 0.8,
        useWebWorker: true,
        fileType: "image/jpeg"
    };

    const compressedFile = await imageCompression(file, options);

    console.log("압축 전:", file.size / 1024, "KiB");
    console.log("압축 후:", compressedFile.size / 1024, "KiB");

    return compressedFile;
}