"use client";
import { cn } from "@/lib/utils";
import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import { IconUpload } from "@tabler/icons-react";
import { useDropzone } from "react-dropzone";
import TrashIcon from "@/components/ui/trash-icon";

const mainVariant = {
  initial: {
    x: 0,
    y: 0,
  },
  animate: {
    x: 20,
    y: -20,
    opacity: 0.9,
  },
};

const secondaryVariant = {
  initial: {
    opacity: 0,
  },
  animate: {
    opacity: 1,
  },
};

export const FileUpload = ({
  onChange,
  multiple = false,
}: {
  onChange?: (files: File[]) => void;
  multiple?: boolean;
}) => {
  const [files, setFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (newFiles: File[]) => {
    if (!newFiles.length) return;

    let updatedFiles: File[];

    if (multiple) {
      updatedFiles = [...files, ...newFiles];
    } else {
      updatedFiles = [newFiles[0]];
    }

    setFiles(updatedFiles);
    if (onChange) {
      onChange(updatedFiles);
    }
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const { getRootProps, isDragActive } = useDropzone({
    multiple: multiple,
    noClick: true,
    maxFiles: multiple ? 20 : 1,
    accept: {
      "image/png": [],
      "image/jpeg": [],
      "image/webp": [],
      "image/avif": [],
      "image/gif": [],
      "image/tiff": [],
    },
    onDrop: handleFileChange,
    onDropRejected: () => {
      alert("Supported formats: PNG, JPEG, WEBP, AVIF, GIF, TIFF.");
    },
  });

  const removeFile = (index: number) => {
    const updated = files.filter((_, i) => i !== index);
    setFiles(updated);
    if (onChange) {
      onChange(updated);
    }
  };

  return (
    <div className="w-full" {...getRootProps()}>
      <motion.div
        onClick={handleClick}
        className="group/file relative block w-full cursor-pointer overflow-hidden rounded-xl bg-white p-10"
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple={multiple}
          accept="image/png,image/jpeg,image/webp,image/avif,image/gif,image/tiff"
          onChange={(e) => handleFileChange(Array.from(e.target.files || []))}
          className="hidden"
        />
        <div className="absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,white,transparent)]">
          <GridPattern />
        </div>
        <div className="flex flex-col items-center justify-center">
          <p className="relative z-20 font-sans text-base font-bold text-[#0F172A]">
            Upload image
          </p>

          <p className="relative z-20 mt-1.5 font-sans text-sm font-normal text-[#64748B]">
            Drag &amp; drop an image here or click to browse
          </p>
          <div className="relative mx-auto mt-10 w-full max-w-xl">
            {files.length > 0 &&
              files.map((file, index) => (
                <motion.div
                  key={`${file.name}-${file.lastModified}`}
                  whileHover="animate"
                  transition={{
                    type: "spring",
                    stiffness: 320,
                    damping: 24,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                  className="relative z-40 mx-auto mt-4 flex w-full flex-col items-start justify-start overflow-hidden rounded-xl border border-transparent bg-white p-4 md:h-24 shadow-[var(--shadow-surface)]"
                >
                  <div className="flex w-full items-center justify-between gap-4">
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      layout
                      className="max-w-xs truncate text-sm font-medium text-[#0F172A]"
                    >
                      {file.name}
                    </motion.p>

                    <div className="flex items-center gap-3">
                      <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        layout
                        className="w-fit shrink-0 rounded-lg bg-slate-100 border border-slate-200/80 px-2.5 py-1 text-xs font-medium tabular-nums text-[#0F172A]"
                      >
                        {(file.size / (1024 * 1024)).toFixed(2)} MB
                      </motion.p>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFile(index);
                        }}
                        aria-label="Remove file"
                        className="group p-1.5 rounded-md hover:bg-red-50 transition"
                      >
                        <TrashIcon className="h-4 w-4 text-slate-400 group-hover:text-red-500 transition-colors" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 flex w-full flex-col items-start justify-between text-xs text-[#64748B] md:flex-row md:items-center">
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      layout
                      className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-[#475569]"
                    >
                      {file.type || "image"}
                    </motion.p>

                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      layout
                    >
                      modified{" "}
                      {new Date(file.lastModified).toLocaleDateString()}
                    </motion.p>
                  </div>
                </motion.div>
              ))}
            {!files.length && (
              <motion.div
                variants={mainVariant}
                initial="initial"
                whileHover="animate"
                transition={{
                  type: "spring",
                  stiffness: 300,
                  damping: 20,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleClick();
                }}
                layoutId="file-upload"
                className={cn(
                  "relative z-40 mx-auto mt-4 flex h-32 w-full max-w-[8rem] items-center justify-center rounded-xl border border-transparent bg-white group-hover/file:ring-1 group-hover/file:ring-lime-400 transition-[box-shadow,transform] duration-150",
                  "shadow-[0px_10px_30px_rgba(15,23,42,0.08),0px_0px_0px_1px_rgba(15,23,42,0.06)]"
                )}
              >
                {isDragActive ? (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col items-center gap-1 text-xs font-medium text-[#0F172A]"
                  >
                    Drop it
                    <IconUpload className="h-4 w-4 text-[#0F172A]" />
                  </motion.p>
                ) : (
                  <IconUpload className="h-5 w-5 text-[#475569] group-hover/file:text-[#0F172A] transition-colors" />
                )}
              </motion.div>
            )}

            {!files.length && (
              <motion.div
                variants={secondaryVariant}
                className="absolute inset-0 z-30 mx-auto mt-4 flex h-32 w-full max-w-[8rem] items-center justify-center rounded-xl border border-dashed border-lime-500 bg-lime-50/40 opacity-0"
              />
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export function GridPattern() {
  const columns = 41;
  const rows = 11;
  return (
    <div className="flex shrink-0 scale-105 flex-wrap items-center justify-center gap-x-px gap-y-px bg-slate-100">
      {Array.from({ length: rows }).map((_, row) =>
        Array.from({ length: columns }).map((_, col) => {
          const index = row * columns + col;
          return (
            <div
              key={`${col}-${row}`}
              className={`flex h-10 w-10 shrink-0 rounded-[2px] ${
                index % 2 === 0
                  ? "bg-white"
                  : "bg-slate-50 shadow-[0px_0px_1px_2px_rgba(241,245,249,1)_inset]"
              }`}
            />
          );
        })
      )}
    </div>
  );
}
