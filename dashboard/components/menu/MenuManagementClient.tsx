'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { useMemo, useState } from 'react'
import { Pencil, Plus, Trash2, X } from 'lucide-react'
import {
  DUMMY_MENU_SEED,
  MENU_CATEGORIES,
  type DummyMenuItem,
  type MenuCategory,
} from '@/lib/menu-dummy'
import { DemoLoadGate } from '@/components/ui/DemoLoadGate'
import { useToast } from '@/components/ui/Toast'

function formatPkRupees(amount: number) {
  return `Rs. ${amount.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`
}

function newId() {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

type FormState = {
  name: string
  nameUrdu: string
  price: string
  category: MenuCategory
  stock: string
  perishable: boolean
  available: boolean
}

const emptyForm: FormState = {
  name: '',
  nameUrdu: '',
  price: '',
  category: 'Burgers',
  stock: '0',
  perishable: true,
  available: true,
}

export function MenuManagementClient() {
  return (
    <DemoLoadGate rows={5}>
      <MenuInner />
    </DemoLoadGate>
  )
}

function MenuInner() {
  const [items, setItems] = useState<DummyMenuItem[]>(DUMMY_MENU_SEED)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const { success } = useToast()

  const sorted = useMemo(
    () =>
      [...items].sort((a, b) =>
        a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })
      ),
    [items]
  )

  function openAdd() {
    setEditingId(null)
    setForm(emptyForm)
    setModalOpen(true)
  }

  function openEdit(item: DummyMenuItem) {
    setEditingId(item.id)
    setForm({
      name: item.name,
      nameUrdu: item.nameUrdu ?? '',
      price: String(item.price),
      category: (MENU_CATEGORIES.includes(item.category as MenuCategory)
        ? item.category
        : 'Burgers') as MenuCategory,
      stock: String(item.stock),
      perishable: item.perishable,
      available: item.available,
    })
    setModalOpen(true)
  }

  function closeModal() {
    setModalOpen(false)
    setEditingId(null)
    setForm(emptyForm)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const price = parseFloat(form.price)
    const stock = parseInt(form.stock, 10)
    if (!form.name.trim() || !Number.isFinite(price) || price < 0) return
    const stockVal = Number.isFinite(stock) && stock >= 0 ? stock : 0
    const urdu = form.nameUrdu.trim() || null

    if (editingId) {
      setItems((prev) =>
        prev.map((row) =>
          row.id === editingId
            ? {
                ...row,
                name: form.name.trim(),
                nameUrdu: urdu,
                price,
                category: form.category,
                stock: stockVal,
                perishable: form.perishable,
                available: form.available,
              }
            : row
        )
      )
      success('Item updated')
    } else {
      setItems((prev) => [
        ...prev,
        {
          id: newId(),
          name: form.name.trim(),
          nameUrdu: urdu,
          price,
          category: form.category,
          available: form.available,
          stock: stockVal,
          perishable: form.perishable,
        },
      ])
      success('Item added')
    }
    closeModal()
  }

  function toggleAvailable(id: string) {
    setItems((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, available: !row.available } : row
      )
    )
  }

  function handleDelete(id: string) {
    const item = items.find((i) => i.id === id)
    if (!item) return
    setItems((prev) => prev.filter((row) => row.id !== id))
    // Fake either Deleted or Archived
    success(
      Math.random() > 0.5 ? `Deleted “${item.name}”` : `Archived “${item.name}”`
    )
  }

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Menu
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Add, edit, and remove dishes with local dummy data.
          </p>
        </div>

        <Dialog.Root
          open={modalOpen}
          onOpenChange={(open) => {
            if (!open) closeModal()
          }}
        >
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-gradient-to-r from-brand to-brand-dark px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand/25 ring-2 ring-brand/25 transition hover:from-brand-light hover:to-brand-dark"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Add item
          </button>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
            <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[min(100vw-2rem,500px)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-brand/20 bg-white shadow-2xl ring-2 ring-brand/25 focus:outline-none">
              <div className="border-b border-neutral-100 bg-gradient-to-r from-brand to-brand-dark px-6 py-4 text-white">
                <div className="flex items-start justify-between gap-2">
                  <Dialog.Title className="text-lg font-bold">
                    {editingId ? 'Edit menu item' : 'Add menu item'}
                  </Dialog.Title>
                  <Dialog.Close
                    className="rounded-lg p-1 transition hover:bg-white/15"
                    aria-label="Close"
                  >
                    <X className="h-5 w-5" />
                  </Dialog.Close>
                </div>
                <Dialog.Description className="mt-1 text-sm text-white/90">
                  Saved locally — no backend required
                </Dialog.Description>
              </div>
              <form onSubmit={handleSubmit} className="flex flex-col">
                <div className="max-h-[60vh] space-y-4 overflow-y-auto px-6 py-5">
                  <div>
                    <label
                      htmlFor="m-name"
                      className="block text-sm font-semibold text-neutral-800"
                    >
                      Name
                    </label>
                    <input
                      id="m-name"
                      required
                      value={form.name}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, name: e.target.value }))
                      }
                      className="mt-2 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="m-urdu"
                      className="block text-sm font-semibold text-neutral-800"
                    >
                      Urdu name
                    </label>
                    <input
                      id="m-urdu"
                      dir="rtl"
                      value={form.nameUrdu}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, nameUrdu: e.target.value }))
                      }
                      className="mt-2 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="m-price"
                        className="block text-sm font-semibold text-neutral-800"
                      >
                        Price (PKR)
                      </label>
                      <input
                        id="m-price"
                        type="number"
                        min={0}
                        step={0.01}
                        required
                        value={form.price}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, price: e.target.value }))
                        }
                        className="mt-2 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="m-stock"
                        className="block text-sm font-semibold text-neutral-800"
                      >
                        Stock
                      </label>
                      <input
                        id="m-stock"
                        type="number"
                        min={0}
                        value={form.stock}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, stock: e.target.value }))
                        }
                        className="mt-2 w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="m-cat"
                      className="block text-sm font-semibold text-neutral-800"
                    >
                      Category
                    </label>
                    <select
                      id="m-cat"
                      value={form.category}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          category: e.target.value as MenuCategory,
                        }))
                      }
                      className="mt-2 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                    >
                      {MENU_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-4">
                    <label className="inline-flex items-center gap-2 text-sm font-medium text-neutral-800">
                      <input
                        type="checkbox"
                        checked={form.perishable}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            perishable: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-neutral-300 text-brand focus:ring-brand"
                      />
                      Perishable
                    </label>
                    <label className="inline-flex items-center gap-2 text-sm font-medium text-neutral-800">
                      <input
                        type="checkbox"
                        checked={form.available}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            available: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-neutral-300 text-brand focus:ring-brand"
                      />
                      Available
                    </label>
                  </div>
                </div>
                <div className="border-t border-neutral-100 bg-neutral-50 px-6 py-4">
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-gradient-to-r from-brand to-brand-dark py-3 text-sm font-semibold text-white shadow-md ring-2 ring-brand/25 hover:from-brand-light hover:to-brand-dark"
                  >
                    {editingId ? 'Save changes' : 'Add item'}
                  </button>
                </div>
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </section>

      <div className="mt-8 overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.06)] ring-1 ring-brand/15">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-brand/20 bg-gradient-to-r from-brand via-brand to-brand-dark text-white">
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Name
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Category
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Price
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Stock
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Flags
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Available
                </th>
                <th className="whitespace-nowrap px-4 py-3.5 font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {sorted.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-14 text-center text-neutral-500"
                  >
                    No menu items yet. Add your first dish.
                  </td>
                </tr>
              ) : (
                sorted.map((item) => (
                  <tr key={item.id} className="bg-white hover:bg-orange-50/40">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-neutral-900">
                        {item.name}
                      </p>
                      {item.nameUrdu ? (
                        <p className="mt-0.5 text-xs text-neutral-500" dir="rtl">
                          {item.nameUrdu}
                        </p>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-neutral-700">
                      {item.category}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-neutral-900">
                      {formatPkRupees(item.price)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-neutral-700">
                      {item.stock}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      {item.perishable ? (
                        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-500/30">
                          Perishable
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-semibold text-neutral-600 ring-1 ring-neutral-300">
                          Shelf-stable
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.available}
                        onClick={() => toggleAvailable(item.id)}
                        className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                          item.available
                            ? 'bg-gradient-to-r from-brand to-brand-dark ring-2 ring-brand/25'
                            : 'bg-neutral-200'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition ${
                            item.available ? 'left-5' : 'left-0.5'
                          }`}
                        />
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-brand/30 bg-white px-3 py-1.5 text-xs font-semibold text-brand hover:bg-orange-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
