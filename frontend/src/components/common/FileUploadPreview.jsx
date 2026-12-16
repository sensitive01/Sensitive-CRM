import React, { useState, useId } from "react";
import { X } from "lucide-react";

const FileUploadPreview = ({
  label,
  name,
  accept,
  value,
  onChange,
  previewUrl,
  className = "",
}) => {
  const inputId = useId();
  const [showPreview, setShowPreview] = useState(false);

  const resolvedUrl =
    previewUrl ||
    (typeof value === "string" && (value.startsWith("http") || value.startsWith("data:"))
      ? value
      : null);

  const displayText =
    value instanceof File
      ? value.name
      : resolvedUrl
      ? "File uploaded (click to view)"
      : "No file chosen";

  return (
    <div className={className}>
      {label && <label className="block text-sm font-semibold text-slate-700 mb-1">{label}</label>}
      <input
        id={inputId}
        type="file"
        name={name}
        accept={accept}
        onChange={onChange}
        className="hidden"
      />
      <div
        className="w-full px-3 py-2 border border-slate-300 rounded-lg flex items-center justify-between gap-3 bg-white"
      >
        <button
          type="button"
          onClick={() => {
            if (resolvedUrl) setShowPreview(true);
          }}
          disabled={!resolvedUrl}
          className={`text-sm truncate text-left flex-1 ${
            resolvedUrl
              ? "text-blue-600 hover:text-blue-700 font-medium underline underline-offset-2 cursor-pointer"
              : "text-slate-400 cursor-default"
          }`}
          title={resolvedUrl ? "Click to preview file" : undefined}
        >
          {displayText}
        </button>
        <label
          htmlFor={inputId}
          className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md text-xs font-semibold text-indigo-700 cursor-pointer shrink-0 transition-colors"
        >
          {resolvedUrl ? "Upload New" : "Upload Image"}
        </label>
      </div>

      {showPreview && resolvedUrl && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setShowPreview(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 truncate pr-4">
                {value instanceof File ? value.name : label || "Attachment Preview"}
              </h3>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex-1 overflow-auto flex items-center justify-center">
              {String(resolvedUrl).startsWith("data:application/pdf") ||
              String(resolvedUrl).toLowerCase().endsWith(".pdf") ? (
                <iframe
                  src={resolvedUrl}
                  title="Attachment Preview"
                  className="w-full h-[75vh] rounded-lg bg-white border border-slate-200"
                />
              ) : (
                <>
                  <img
                    src={resolvedUrl}
                    alt="Attachment Preview"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                      if (e.currentTarget.nextSibling) {
                        e.currentTarget.nextSibling.style.display = "block";
                      }
                    }}
                    className="max-w-full max-h-[75vh] rounded-lg object-contain shadow"
                  />
                  <p style={{ display: "none" }} className="text-sm text-slate-500">
                    Unable to preview this file.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FileUploadPreview;
