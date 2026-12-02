import { describe, expect, it } from 'vitest'
import { parse } from '../src/parse'
import { buildBinaryFbx } from './helpers/binary-fbx'

describe('binary scalar runs', () => {
  it('packs 8+ scalar doubles into .a', () => {
    const values = Array.from({ length: 8 }, (_, i) => i - 3.25)
    const doc = parse(
      buildBinaryFbx({
        version: 6100,
        nodes: [{ name: 'Vertices', props: values.map((value) => ({ kind: 'D' as const, value })) }],
      }),
    )
    const node = doc.tree.Vertices as { a?: Float64Array; propertyList: ArrayLike<number> }
    expect(Array.from(node.a ?? [])).toEqual(values)
    expect(node.propertyList).toBe(node.a)
  })

  it('packs scalar int32 runs, including negatives', () => {
    const values = [0, 1, -3, 4, 5, 6, 7, -9]
    const doc = parse(
      buildBinaryFbx({
        version: 7400,
        nodes: [{ name: 'Indexes', props: values.map((value) => ({ kind: 'I' as const, value })) }],
      }),
    )
    const node = doc.tree.Indexes as { a?: Float64Array }
    expect(Array.from(node.a ?? [])).toEqual(values)
  })

  it('falls back when a long run contains a string', () => {
    const doc = parse(
      buildBinaryFbx({
        version: 7400,
        nodes: [
          {
            name: 'Mixed',
            props: [
              { kind: 'D', value: 1.5 },
              { kind: 'D', value: 2.5 },
              { kind: 'S', value: 'name' },
              { kind: 'I', value: 7 },
              { kind: 'D', value: 3 },
              { kind: 'D', value: 4 },
              { kind: 'D', value: 5 },
              { kind: 'D', value: 6 },
            ],
          },
        ],
      }),
    )
    const node = doc.tree.Mixed as { a?: Float64Array; propertyList: unknown[] }
    expect(node.a).toBeUndefined()
    expect(node.propertyList).toEqual([1.5, 2.5, 'name', 7, 3, 4, 5, 6])
  })

  it('does not pack runs shorter than 8; normalize still promotes Vertices.a', () => {
    const values = [0, 0, 0, 1, 0, 0, 0]
    const doc = parse(
      buildBinaryFbx({
        version: 6100,
        nodes: [
          {
            name: 'Objects',
            children: [
              {
                name: 'Model',
                props: [
                  { kind: 'S', value: 'Model::Body' },
                  { kind: 'S', value: 'Mesh' },
                ],
                children: [
                  { name: 'Vertices', props: values.map((value) => ({ kind: 'D' as const, value })) },
                ],
              },
            ],
          },
        ],
      }),
    )
    const geometry = (doc.tree.Objects as { Geometry?: Record<string, { Vertices?: { a?: Float64Array; propertyList: unknown[] } }> })
      .Geometry
    const node = Object.values(geometry ?? {})[0]?.Vertices
    expect(Array.isArray(node?.propertyList)).toBe(true)
    expect(node?.propertyList).not.toBe(node?.a)
    expect(Array.from(node?.a ?? [])).toEqual(values)
  })
})
