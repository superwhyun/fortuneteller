/** 계산이 실제로 거친 단계의 기록. 플로우차트 화면은 이 기록만 재생한다. */
export interface TableCell { label: string; value?: string; hit?: boolean }
export interface TraceTable { caption: string; columns: number; cells: TableCell[] }

export interface TraceStep {
  /** 플로우차트 노드 id */
  id: string;
  /** 실제 값이 들어간 계산 과정 */
  lines: string[];
  /** 이 단계의 결론 */
  out: string;
  /** 갈림길에서 고른 쪽 */
  yes?: boolean;
  table?: TraceTable;
}

export interface Traced<T> { result: T; trace: TraceStep[] }
