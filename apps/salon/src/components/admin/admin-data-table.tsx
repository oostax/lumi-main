"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2 } from "lucide-react";

interface DataTableProps<T> {
  columns: {
    accessorKey?: string;
    id?: string;
    header: string;
    cell?: (props: { row: { original: T } }) => React.ReactNode;
    className?: string;
    hidden?: boolean;
  }[];
  data: T[];
  loading?: boolean;
  searchInputPlaceholder?: string;
  searchColumnKey?: string;
  hideSearch?: boolean;
}

export function AdminDataTable<T>({
  columns,
  data,
  loading = false,
  searchInputPlaceholder = "Поиск...",
  searchColumnKey,
  hideSearch = false,
}: DataTableProps<T>) {
  const [searchQuery, setSearchQuery] = useState("");

  // Filter data based on search query if searchColumnKey is provided
  const filteredData = searchColumnKey && !hideSearch
    ? data.filter((item) => {
        const searchValue = (item as any)[searchColumnKey];
        return searchValue
          ? String(searchValue).toLowerCase().includes(searchQuery.toLowerCase())
          : true;
      })
    : data;

  // Filter out columns that are hidden
  const visibleColumns = columns.filter(column => !column.hidden);

  return (
    <div className="space-y-4">
      {!hideSearch && (
        <div className="flex items-center justify-between mt-4">
          <Input
            placeholder={searchInputPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="max-w-sm"
          />
        </div>
      )}

      <div className="rounded-md border overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {visibleColumns.map((column) => (
                <TableHead 
                  key={column.id || column.accessorKey || column.header}
                  className={column.className}
                >
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={visibleColumns.length} className="h-24 text-center">
                  <div className="flex justify-center items-center">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span className="ml-2">Загрузка...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={visibleColumns.length} className="h-24 text-center">
                  Нет данных для отображения
                </TableCell>
              </TableRow>
            ) : (
              filteredData.map((row, index) => (
                <TableRow key={index}>
                  {visibleColumns.map((column) => (
                    <TableCell 
                      key={column.id || column.accessorKey || column.header}
                      className={column.className}
                    >
                      {column.cell
                        ? column.cell({ row: { original: row } })
                        : column.accessorKey
                        ? (row as any)[column.accessorKey]
                        : null}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
} 