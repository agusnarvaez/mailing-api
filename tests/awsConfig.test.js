import { beforeEach, describe, expect, it, vi } from 'vitest'

const sesClientCtorMock = vi.hoisted(() =>
  vi.fn().mockImplementation(function SesClientMock(config) {
    this.config = config
  })
)

vi.mock('@aws-sdk/client-ses', () => ({
  SESClient: sesClientCtorMock,
}))

vi.mock('@aws-sdk/client-sesv2', () => ({
  SESv2Client: sesClientCtorMock,
}))

describe('awsConfig', () => {
  beforeEach(() => {
    vi.resetModules()
    sesClientCtorMock.mockClear()
  })

  it('crea cliente SES con config válida y cachea la instancia', async () => {
    vi.doMock('../src/config/env.js', () => ({
      env: {
        aws: {
          accessKeyId: 'key',
          secretAccessKey: 'secret',
          region: 'us-east-1',
        },
      },
    }))

    const { getSesClient, getSesV2Client } = await import('../src/services/awsConfig.js')

    const first = getSesClient()
    const second = getSesClient()

    expect(first).toBe(second)
    expect(sesClientCtorMock).toHaveBeenCalledTimes(1)
    expect(sesClientCtorMock).toHaveBeenCalledWith({
      credentials: {
        accessKeyId: 'key',
        secretAccessKey: 'secret',
      },
      region: 'us-east-1',
    })
    expect(getSesV2Client()).toBe(getSesV2Client())
    expect(sesClientCtorMock).toHaveBeenCalledTimes(2)
  })

  it('lanza AppError cuando falta configuración AWS', async () => {
    vi.doMock('../src/config/env.js', () => ({
      env: {
        aws: {
          accessKeyId: 'key',
          secretAccessKey: '',
          region: 'us-east-1',
        },
      },
    }))

    const { getSesClient } = await import('../src/services/awsConfig.js')

    expect(() => getSesClient()).toThrowError('AWS SES configuration is incomplete')
  })
})