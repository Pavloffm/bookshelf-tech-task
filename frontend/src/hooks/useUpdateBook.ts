import { useMutation, useQueryClient } from '@tanstack/react-query'
import { updateBookStatus } from '../api/books'
import type { Book } from '../types/book'

export function useUpdateBook() {
  const client = useQueryClient()
  return useMutation({
    mutationKey: ['book-write'],
    mutationFn: updateBookStatus,
    retry: false,
    onSuccess: async (book) => {
      await client.cancelQueries({ queryKey: ['books'] })
      client.setQueryData<Book[]>(['books'], (books) =>
        books?.map((item) => (item.id === book.id ? book : item)),
      )
      void client.invalidateQueries({ queryKey: ['books'] })
    },
  })
}
