import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import React from 'react';
import { C } from '../../Screens/Utils/ColorFonts';
import { HS, MS, VS } from '../../Screens/Utils/Constants';
import CommonButton from '../CommonButton/CommonButton';
import { filterOptions } from '../../Screens/Utils/Types';

const FilterModal = ({
  visible,
  onClose = () => {},
  OnPressYes = () => {},
  options = [],
  selected,
}: {
  visible: boolean;
  onClose?: (value: boolean) => void;
  OnPressYes?: (value: filterOptions) => void;
  options: filterOptions[];
  selected: filterOptions;
}) => {
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={{ flex: 1 }}>
        <TouchableOpacity
          activeOpacity={0.6}
          onPress={() => onClose(true)}
          style={{ flex: 1 }}
        />

        <View
          style={{
            flex: 1,
            backgroundColor: C.WHITE,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            paddingVertical: VS(20),
            paddingHorizontal: HS(20),
          }}
        >
          <Text style={{ fontSize: 20, color: C.BLACK }}>Sort By</Text>

          {options.map(item => {
            const isSelected = selected === item;

            return (
              <TouchableOpacity
                key={item}
                activeOpacity={0.6}
                onPress={() => OnPressYes(item)}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'flex-start',
                  alignItems: 'center',
                  marginTop: VS(10),
                }}
              >
                <View
                  style={{
                    height: MS(20),
                    width: MS(20),
                    borderRadius: MS(20),
                    borderWidth: 1,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {isSelected && (
                    <View
                      style={{
                        height: MS(13),
                        width: MS(13),
                        backgroundColor: C.PRIMARY,
                        borderRadius: MS(20),
                      }}
                    />
                  )}
                </View>

                <Text
                  style={{
                    fontSize: MS(18),
                    color: isSelected ? C.PRIMARY : C.BLACK,
                    marginLeft: HS(20),
                  }}
                >
                  {item}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </Modal>
  );
};

export default FilterModal;

const styles = StyleSheet.create({});
