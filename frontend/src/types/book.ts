export type BookStatus = 'reading' | 'want_to_read' | 'finished'

export interface Book {
  id: number
  title: string
  author: string
  status: BookStatus
  created_at: string
  updated_at: string
}
