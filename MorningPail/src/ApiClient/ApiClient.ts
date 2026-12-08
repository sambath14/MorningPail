import axios from 'axios';
import { BASEURL } from './Constants';

const ApiClient = axios.create({
  baseURL: BASEURL,
  headers: {
    Accept: 'application/json',
  },
});

export const get = async <T>(url: string): Promise<T | null> => {
  try {
    const res = await ApiClient.get<T>(url);
    if (res?.status >= 200 && res?.status < 300) {
      return res.data;
    } else {
      return null;
    }
  } catch (error) {
    return null;
  }
};
