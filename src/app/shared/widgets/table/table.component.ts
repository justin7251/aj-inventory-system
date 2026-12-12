import { AfterViewInit, Component, Input, TemplateRef, ViewChild } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';

export interface TableRow {
  id?: string;
  [key: string]: unknown;
}

@Component({
  selector: 'app-widget-table', standalone: false,
  templateUrl: './table.component.html', styleUrls: ['./table.component.scss']
})
export class TableComponent implements AfterViewInit {
  readonly dataSource = new MatTableDataSource<TableRow>();
  readonly selected = new Set<string>();
  comfortable = false;
  search = '';
  status = '';
  @Input() label = 'Records';
  @Input() placeholder = 'Search records';
  @Input() emptyMessage = 'No records yet.';
  @Input() columnHeader: Record<string,string> = {};
  @Input() cells: Record<string,TemplateRef<unknown>> = {};
  @Input() detailColumns: string[] = [];
  details = false;
  @Input() statuses: string[] = [];
  @ViewChild(MatPaginator) paginator: MatPaginator;
  @ViewChild(MatSort) sort: MatSort;

  counts: Record<string,number> = {};

  @Input() set tableData(rows: TableRow[]) {
    this.dataSource.data = rows || [];
    this.counts = {};
    for (const row of this.dataSource.data) {
      const key = String(row.status);
      this.counts[key] = (this.counts[key] || 0) + 1;
    }
    const visible = new Set(this.dataSource.filteredData.map(row => row.id));
    this.selected.forEach(id => { if (!visible.has(id)) this.selected.delete(id); });
  }

  constructor() {
    this.dataSource.filterPredicate = row =>
      (!this.status || row.status === this.status) &&
      (!this.search || [row.id, row['keywords'], ...this.columnKeys.map(key => row[key])]
        .some(value => String(value ?? '').toLowerCase().includes(this.search)));
    this.dataSource.sortingDataAccessor = (row, key) => {
      const value = row[key];
      if (value instanceof Date) return value.getTime();
      return typeof value === 'number' ? value : String(value ?? '').toLowerCase();
    };
  }

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  get columnKeys() { return Object.keys(this.columnHeader); }
  get visibleKeys() {
    return this.details ? this.columnKeys : this.columnKeys.filter(key => !this.detailColumns.includes(key));
  }

  get allSelected() { return this.selected.size > 0 && this.selected.size === this.dataSource.filteredData.length; }

  applyFilter(value: string, status: string) {
    this.search = value.trim().toLowerCase();
    this.status = status;
    this.selected.clear();
    this.dataSource.filter = this.search + '|' + this.status;
    this.paginator.firstPage();
  }

  toggleAll() {
    if (this.allSelected) this.selected.clear();
    else this.dataSource.filteredData.forEach(row => { if (row.id) this.selected.add(row.id); });
  }

  toggle(id: string) {
    if (!this.selected.delete(id)) this.selected.add(id);
  }

  exportSelected() {
    const keys = this.columnKeys.filter(key => key !== 'actions');
    const rows = this.dataSource.filteredData.filter(row => this.selected.has(row.id));
    const csv = [this.columnHeader, ...rows].map(row => keys.map(key => {
      const value = row[key];
      let text = value instanceof Date ? value.toISOString() : String(value ?? '');
      if (typeof value === 'string' && /^\s*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"', '""') + '"';
    }).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], {type:'text/csv;charset=utf-8'}));
    link.download = this.label.toLowerCase().replace(/ /g, '-') + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
}
