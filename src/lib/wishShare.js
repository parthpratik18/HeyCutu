import { supabase } from './supabase.js'

export async function createWishShareLink(wishType, payload) {
  if (!supabase) throw new Error('Wish sharing is temporarily unavailable.')
  const { data, error } = await supabase.functions.invoke('wish-share', {
    body: { action: 'create', wish_type: wishType, payload }
  })
  if (error) {
    let detail = ''
    try { detail = (await error.context?.json())?.error || '' } catch {}
    throw new Error(detail || error.message || 'Could not create your wish link.')
  }
  if (data?.error) throw new Error(data.error)
  if (!data?.slug) throw new Error('The sharing link was not created. Please try again.')
  return `${location.origin}/${data.slug}/`
}
