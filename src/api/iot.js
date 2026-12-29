import request from './config'

export const iotAPI = {
  getDevices: () => request({ url: '/iot/devices', method: 'get' }),
  getTelemetry: (deviceId, limit = 40) => request({
    url: '/iot/telemetry',
    method: 'get',
    params: { deviceId, limit }
  }),
  getFaults: (limit = 30) => request({
    url: '/iot/faults',
    method: 'get',
    params: { limit }
  }),
  injectFault: (deviceId, faultType) => request({
    url: '/iot/inject-fault',
    method: 'post',
    data: { deviceId, faultType }
  }),
  publishFaultArticle: (faultId) => request({
    url: `/iot/faults/${faultId}/publish-article`,
    method: 'post'
  }),
  diagnoseModbus: (hexFrame) => request({
    url: '/iot/diagnose/modbus',
    method: 'post',
    data: { hexFrame }
  }),
  diagnoseMqtt: (payload) => request({
    url: '/iot/diagnose/mqtt',
    method: 'post',
    data: payload
  }),
  diagnoseCoap: (hexPacket) => request({
    url: '/iot/diagnose/coap',
    method: 'post',
    data: { hexPacket }
  }),
  getBaseUrl: () => request.defaults.baseURL || '/api'
}
