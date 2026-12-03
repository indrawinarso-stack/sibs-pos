import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import { Product } from '../types/pos';
import {
  ExcelParseResult,
  ParsedExcelRow,
  downloadImportTemplateExcel,
  parseProductsExcelFile,
} from '../utils/excel';
import { formatIDR } from '../utils/format';

interface ExcelImportModalProps {
  isOpen: boolean;
  existingProducts: Product[];
  onClose: () => void;
  onImportConfirm: (
    rows: ParsedExcelRow[],
    mode: 'upsert' | 'add_only'
  ) => Promise<{ added: number; updated: number; skipped: number }>;
}

export function ExcelImportModal({
  isOpen,
  existingProducts,
  onClose,
  onImportConfirm,
}: ExcelImportModalProps) {
  const [parseResult, setParseResult] = useState<ExcelParseResult | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [importMode, setImportMode] = useState<'upsert' | 'add_only'>('upsert');
  const [isParsing, setIsParsing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setParseResult(null);
      setSelectedFileName('');
      setImportMode('upsert');
      setFileError(null);
      setIsParsing(false);
      setIsSubmitting(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setFileError(null);
    setIsParsing(true);
    setSelectedFileName(file.name);

    try {
      const result = await parseProductsExcelFile(file, existingProducts);
      if (result.totalRows === 0) {
        setFileError(
          'File Excel kosong atau nama kolom tidak dikenali. Gunakan template yang tersedia.'
        );
        setParseResult(null);
      } else {
        setParseResult(result);
      }
    } catch {
      setFileError(
        'Gagal membaca file Excel. Pastikan format file adalah .xlsx, .xls, atau .csv yang valid.'
      );
      setParseResult(null);
    } finally {
      setIsParsing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    handleFileSelected(file);
  };

  const handleConfirmImport = async () => {
    if (!parseResult || parseResult.validCount === 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const validRows = parseResult.rows.filter((r) => r.status !== 'invalid');
      await onImportConfirm(validRows, importMode);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const actionableCount = parseResult
    ? importMode === 'upsert'
      ? parseResult.newCount + parseResult.updateCount
      : parseResult.newCount
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-import-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl overflow-hidden shadow-xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2
              id="excel-import-title"
              className="text-base font-bold text-slate-900"
            >
              Impor Daftar Produk dari Excel
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Perubahan produk dan stok akan otomatis diperbarui di semua perangkat yang terhubung.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Tutup modal impor Excel"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Template & Upload Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-600">
              <span className="font-bold text-slate-900">Langkah 1:</span>{' '}
              Unggah kolom utama (Barcode, Item Code, Nama Produk, Satuan, Harga
              Modal, Harga Jual, Stok). Kolom Kategori &amp; Stok Minimum
              bersifat opsional.
            </div>
            <button
              type="button"
              onClick={downloadImportTemplateExcel}
              className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-blue-700" />
              Unduh Template (.xlsx)
            </button>
          </div>

          {/* Drop Zone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl p-6 text-center bg-white hover:bg-blue-50/40 transition-colors cursor-pointer"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto mb-2.5">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-slate-900">
              {isParsing
                ? 'Membaca file Excel...'
                : selectedFileName
                  ? selectedFileName
                  : 'Klik untuk pilih atau seret file Excel ke sini'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Mendukung format .xlsx, .xls, dan .csv
            </p>
          </div>

          {fileError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{fileError}</span>
            </div>
          )}

          {/* Parsed Preview */}
          {parseResult && (
            <div className="space-y-3">
              {/* Summary & Mode Toggle */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                  <span className="font-bold text-slate-900">
                    {parseResult.totalRows} baris terbaca
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-blue-700">
                    {parseResult.newCount} produk baru
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-700">
                    {parseResult.updateCount} update produk
                  </span>
                  {parseResult.invalidCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-red-600">
                        {parseResult.invalidCount} bermasalah
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
                  <button
                    type="button"
                    onClick={() => setImportMode('upsert')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      importMode === 'upsert'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tambah &amp; Perbarui (Barcode)
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('add_only')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      importMode === 'add_only'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Hanya Produk Baru
                  </button>
                </div>
              </div>

              {/* Preview Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="max-h-72 overflow-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500">
                      <tr>
                        <th className="py-2.5 px-3">Baris</th>
                        <th className="py-2.5 px-3">Barcode</th>
                        <th className="py-2.5 px-3">Item Code</th>
                        <th className="py-2.5 px-3">Nama Produk</th>
                        <th className="py-2.5 px-3">Kategori</th>
                        <th className="py-2.5 px-3 text-right">Modal</th>
                        <th className="py-2.5 px-3 text-right">Jual</th>
                        <th className="py-2.5 px-3 text-right">Stok</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parseResult.rows.map((row) => {
                        const isSkipped =
                          row.status === 'update' && importMode === 'add_only';
                        return (
                          <tr
                            key={`${row.rowNumber}-${row.barcode}`}
                            className={
                              row.status === 'invalid'
                                ? 'bg-red-50/70'
                                : isSkipped
                                  ? 'bg-slate-50 text-slate-400'
                                  : ''
                            }
                          >
                            <td className="py-2 px-3 font-mono text-slate-400 tabular-nums">
                              {row.rowNumber}
                            </td>
                            <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                              {row.barcode || '-'}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-700 whitespace-nowrap">
                              {row.itemCode || '-'}
                            </td>
                            <td className="py-2 px-3 font-semibold text-slate-900">
                              {row.name || '-'}
                              {row.warnings.length > 0 && (
                                <div className="text-[11px] font-normal text-amber-700">
                                  {row.warnings.join(', ')}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              {row.category} · {row.unit}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatIDR(row.buyPrice)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                              {formatIDR(row.sellPrice)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                              {row.stock}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              {row.status === 'invalid' ? (
                                <span className="text-red-700 font-semibold">
                                  {row.errors[0]}
                                </span>
                              ) : isSkipped ? (
                                <span className="text-slate-500">
                                  Dilewati (sudah ada)
                                </span>
                              ) : row.status === 'update' ? (
                                <span className="text-amber-800 font-semibold">
                                  Update
                                </span>
                              ) : (
                                <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Baru
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirmImport}
            disabled={actionableCount === 0 || isSubmitting}
            className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl cursor-pointer"
          >
            {isSubmitting
              ? 'Menyimpan & Menyinkronkan...'
              : `Impor ${actionableCount} Produk ke Semua Perangkat`}
          </button>
        </div>
      </div>
    </div>
  );
}
