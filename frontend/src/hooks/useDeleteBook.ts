import { useMutation, useQueryClient } from '@tanstack/react-query'
import { deleteBook } from '../api/books'
import type { Book } from '../types/book'

export function useDeleteBook() {
  const client = useQueryClient()
  return useMutation({
    mutationKey: ['book-write'],
    mutationFn: deleteBook,
    retry: false,
    onSuccess: async (_, id) => {
      await client.cancelQueries({ queryKey: ['books'] })
      client.setQueryData<Book[]>(['books'], (books) =>
        books?.filter((book) => book.id !== id),
      )
      void client.invalidateQueries({ queryKey: ['books'] })
    },
  })
}
