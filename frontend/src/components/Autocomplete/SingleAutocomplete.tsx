import { Search } from 'lucide-react'
import { RootState } from '@/store'
import { setFormData } from '@/features/appTableSlice'
import { Key, useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Autocomplete, AutocompleteItem } from '@heroui/react'

export interface SingleAutocompleteProps<T extends { id: number; name: string }> {
  label?: string
  fetchItems: (search: string) => Promise<T[]>
  formDataKey: string
  placeholder?: string
  isDisabled?: boolean
}

export interface SingleAutocompleteValue {
  id: number
  label: string
}

export const SingleAutocomplete = <T extends { id: number; name: string }>({
  label,
  fetchItems,
  formDataKey,
  placeholder,
  isDisabled,
}: SingleAutocompleteProps<T>) => {
  const dispatch = useDispatch()
  const table = useSelector((state: RootState) => state.appTable)
  const selected = (table.formData?.[formDataKey] as SingleAutocompleteValue | null) ?? null

  const [result, setResult] = useState<T[]>([])
  const [searchValue, setSearchValue] = useState<string>('')
  const [inputValue, setInputValue] = useState<string>(selected?.label ?? '')

  useEffect(() => {
    setInputValue(selected?.label ?? '')
  }, [selected?.id, selected?.label])

  useEffect(() => {
    fetchItems(searchValue)
      .then((res) => setResult(res))
      .catch(console.error)
  }, [searchValue, fetchItems])

  const handleSelectionChange = (key: Key | null) => {
    if (!key) {
      dispatch(setFormData({ name: formDataKey, value: null }))
      setSearchValue('')
      return
    }

    const item = result.find((i) => i.id === Number(key))
    if (!item) return

    dispatch(
      setFormData({
        name: formDataKey,
        value: { id: item.id, label: item.name },
      }),
    )
  }

  const handleInputChange = (value: string) => {
    setInputValue(value)
    if (value !== selected?.label) setSearchValue(value)
  }

  return (
    <div className='flex w-full flex-wrap md:flex-nowrap gap-4'>
      <Autocomplete<T>
        label={label}
        isDisabled={isDisabled}
        listboxProps={{ emptyContent: 'Sin resultados.' }}
        labelPlacement='outside'
        startContent={<Search />}
        placeholder={placeholder}
        defaultItems={result}
        selectedKey={selected ? String(selected.id) : null}
        inputValue={inputValue}
        onInputChange={handleInputChange}
        onSelectionChange={handleSelectionChange}
      >
        {(item) => <AutocompleteItem key={item.id}>{item.name}</AutocompleteItem>}
      </Autocomplete>
    </div>
  )
}
