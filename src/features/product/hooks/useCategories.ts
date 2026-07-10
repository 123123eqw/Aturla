import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'

export interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  created_at: string
  updated_at: string
}

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Fetch all categories
  const fetchCategories = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('name', { ascending: true })

      if (error) throw error
      setCategories(data || [])
      setError(null)
    } catch (err: any) {
      setError(err.message)
      toast.error('Failed to fetch categories')
    } finally {
      setLoading(false)
    }
  }

  // Create category
  const createCategory = async (category: { name: string; description?: string }) => {
    try {
      const slug = category.name.toLowerCase().replace(/\s+/g, '-')
      const { data, error } = await supabase
        .from('categories')
        .insert([{ ...category, slug }])
        .select()
        .single()

      if (error) throw error
      toast.success('Category created successfully')
      await fetchCategories()
      return { data, error: null }
    } catch (err: any) {
      toast.error('Failed to create category')
      return { data: null, error: err.message }
    }
  }

  // Update category
  const updateCategory = async (id: string, updates: { name?: string; description?: string }) => {
    try {
      const updateData: any = { ...updates }
      if (updates.name) {
        updateData.slug = updates.name.toLowerCase().replace(/\s+/g, '-')
      }

      const { data, error } = await supabase
        .from('categories')
        .update(updateData)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      toast.success('Category updated successfully')
      await fetchCategories()
      return { data, error: null }
    } catch (err: any) {
      toast.error('Failed to update category')
      return { data: null, error: err.message }
    }
  }

  // Delete category
  const deleteCategory = async (id: string) => {
    try {
      const { error } = await supabase
        .from('categories')
        .delete()
        .eq('id', id)

      if (error) throw error
      toast.success('Category deleted successfully')
      await fetchCategories()
      return { error: null }
    } catch (err: any) {
      toast.error('Failed to delete category')
      return { error: err.message }
    }
  }

  // Get product count by category name
  const getProductCount = async (categoryName: string) => {
    try {
      const { count, error } = await supabase
        .from('products')
        .select('*', { count: 'exact', head: true })
        .eq('category', categoryName)
        .eq('is_active', true)

      if (error) throw error
      return count || 0
    } catch (err: any) {
      return 0
    }
  }

  // Initial fetch only - categories rarely change, no need for realtime
  useEffect(() => {
    fetchCategories()
  }, [])

  return {
    categories,
    loading,
    error,
    fetchCategories,
    createCategory,
    updateCategory,
    deleteCategory,
    getProductCount,
  }
}
