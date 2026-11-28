import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createBook } from '../api/books'

export function useAddBook() {
  const client = useQueryClient()
  return useMutation({
    mutationKey: ['book-write'],
    mutationFn: createBook,
    retry: false,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['books'] })
    },
  })
}
